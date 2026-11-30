import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import type { Locale } from "./types";
import { useCitySummaries } from "./cityApi";
import { getCitySummaries, type CitySummaryDTO } from "./cityCdp";
import { dataSources } from "./evidenceData";
import { getClaim } from "./claimRegistry";
import { CITY_NAME_ZH } from "./cityNamesZh";
import { OPEN_CHAT_EVENT } from "./chatEvents";

interface Props {
  locale: Locale;
}

interface Message {
  role: "user" | "assistant";
  content: string;
}

const GEMINI_KEY_STORAGE_KEY = "smart-city-thailand-gemini-key";
function removeLegacyGeminiKey() {
  try {
    window.localStorage.removeItem(GEMINI_KEY_STORAGE_KEY);
  } catch {
    // Best-effort browser storage only.
  }
}

function buildGeminiUrl(): string {
  return "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";
}

function buildContext(cities: readonly CitySummaryDTO[], locale: Locale): string {
  const registry = ["proposals", "certified-cities", "promotion-zones", "target-smart-cities-2024-2027"]
    .flatMap(id => {
      const claim = getClaim(id);
      return claim?.sourceUrl
        ? [`[${id}] ${claim.label[locale]}: ${claim.value} · ${claim.observedAt} · ${claim.sourceUrl}`]
        : [];
    })
    .join("\n");

  const cityRows = cities.map(city => {
    const assessment = city.assessmentStatus === "unassessed"
      ? "unassessed proposal; no score or tier"
      : `curated composite ${city.compositeScore.toFixed(1)}/100, tier ${city.tier}; locally verified: ${city.provenance.locallyVerified ? "yes" : "no"}`;
    return `${city.nameEn} / ${city.nameTh} / ${CITY_NAME_ZH[city.id] ?? city.nameEn} · ${city.province} · index designation: ${city.status} · ${assessment} · https://sciti.nonarkara.org/city/${encodeURIComponent(city.id)}/`;
  }).join("\n");

  const sources = dataSources.map(source => `${source.name}: ${source.url}`).join("\n");

  return `You are the Smart City Thailand Index research guide. Answer in the user's language.
Use the records below for factual claims. Cite the supplied link for each claim and include the observation date where supplied. An agency directory is a starting point, not evidence for a specific claim. When the supplied records cannot answer, say what is unknown and suggest how to check it.
A SCITI composite is a curated research estimate. A tier groups composite scores. Provincial context does not establish conditions at a city or site. Keep the SCITI research assessment, official depa designation, and verified service delivery distinct.
For financing questions, suggest checks for project feasibility, local accounts, actual demand, procurement and current programme terms. A tier or score cannot establish eligibility, funding suitability or an investment recommendation.

DATED DEPA CLAIMS
${registry}

SCITI DOSSIERS IN THIS DATASET (${cities.length})
${cityRows}

INDEX METHOD
https://sciti.nonarkara.org/methodology

SOURCE DIRECTORIES
${sources}`;
}

export default function GeminiChat({ locale }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => {
    removeLegacyGeminiKey();
    return () => requestRef.current?.abort();
  }, []);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const keyInputRef = useRef<HTMLInputElement>(null);
  const { data: cities } = useCitySummaries();
  const hasApiKey = apiKey.trim().length > 0;
  const systemPrompt = useMemo(
    () => hasApiKey ? buildContext(cities.length ? cities : getCitySummaries(), locale) : "",
    [cities, hasApiKey, locale],
  );

  // Dialog behaviour: focus the live input on open, close on Escape.
  useEffect(() => {
    if (!open) return;
    (hasApiKey ? inputRef : keyInputRef).current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, hasApiKey]);

  // The navigation holds the chat entry on every viewport narrower than
  // 1280px, because a fixed bottom-right button has nowhere to sit that
  // does not cover the words being read. The button and the navigation
  // entry are the same control in two places, so they are opened through
  // one event rather than by lifting the dialog state into the shell.
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, []);

  const persistApiKey = useCallback(() => {
    const nextKey = apiKeyDraft.trim();
    setApiKey(nextKey);
    setApiKeyDraft("");
  }, [apiKeyDraft]);

  const clearApiKey = useCallback(() => {
    requestRef.current?.abort();
    removeLegacyGeminiKey();
    setApiKey("");
    setApiKeyDraft("");
    setMessages([]);
    setInput("");
  }, []);

  const send = useCallback(async () => {
    if (!input.trim() || loading || !hasApiKey) return;
    const userMsg = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setLoading(true);
    const controller = new AbortController();
    requestRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), 30000);

    try {
      const history = messages.slice(-6).map(m => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }],
      }));

      const res = await fetch(buildGeminiUrl(), {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: [
            ...history,
            { role: "user", parts: [{ text: userMsg }] },
          ],
          generationConfig: {
            maxOutputTokens: 800,
            temperature: 0.7,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "Sorry, I couldn't generate a response.";
      if (!controller.signal.aborted) setMessages(prev => [...prev, { role: "assistant", content: reply }]);
    } catch {
      if (!controller.signal.aborted) setMessages(prev => [...prev, { role: "assistant", content: "Gemini request failed. Check your key and connection." }]);
    } finally {
      clearTimeout(timeout);
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }), 50);
    }
  }, [apiKey, hasApiKey, input, loading, messages, systemPrompt]);

  const t = (en: string, th: string, zh?: string) => locale === "zh" ? (zh ?? en) : locale === "th" ? th : en;

  /* ON A PHONE THE BUTTON SAT ON THE TEXT.
   * The content column is full width at 390px, so a 44px button pinned to
   * the bottom right covered the end of every line that passed beneath it —
   * 21 collisions across 12 routes, one of them cutting a number in half.
   * On a desktop the content column is centred and narrow, so the button
   * sits clear of it and nothing is covered.
   *
   * So on a phone the button tucks away while the reader scrolls down
   * through the text, and comes back the moment they scroll up or return to
   * the top. A control that never sits over the words being read. */
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    const narrow = typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 719px)")
      : { matches: window.innerWidth <= 719 };
    let lastY = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        if (!narrow.matches || y <= 8) {
          setTucked(false);
        } else {
          const delta = y - lastY;
          if (Math.abs(delta) > 8) setTucked(delta > 0);
        }
        lastY = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  if (!open) {
    return (
      <button className={`chat-fab${tucked ? " chat-fab-tucked" : ""}`} onClick={() => setOpen(true)} aria-expanded={false} title={t("Ask about Thai smart cities", "ถามเกี่ยวกับเมืองอัจฉริยะไทย", "询问泰国智慧城市")}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </button>
    );
  }

  return (
    <div className="chat-panel" role="dialog" aria-label={t("Smart City Assistant", "ผู้ช่วยเมืองอัจฉริยะ", "智慧城市助手")}>
      <div className="chat-header">
        <span className="chat-title">{t("Smart City Assistant", "ผู้ช่วยเมืองอัจฉริยะ", "智慧城市助手")}</span>
        <span className="chat-powered">{hasApiKey ? "Gemini" : "BYO key"}</span>
        <button className="chat-close" onClick={() => setOpen(false)} aria-label={t("Close", "ปิด", "关闭")}>×</button>
      </div>

      <div className="chat-messages" ref={scrollRef}>
        {!hasApiKey && (
          <div className="chat-welcome">
            <p>{t(
              "This optional assistant sends your questions and city context to Google. Your own Gemini API key stays in memory until you reload or remove it; it is not saved in browser storage. No project key is bundled.",
              "ผู้ช่วยนี้ส่งคำถามและข้อมูลบริบทเมืองไปยัง Google โดยเก็บ Gemini API key ของคุณในหน่วยความจำจนกว่าจะโหลดหน้าใหม่หรือลบออก ไม่บันทึกในที่เก็บข้อมูลเบราว์เซอร์ และไม่มี key ของโครงการฝังในเว็บไซต์",
              "此助手会将你的问题和城市上下文发送给 Google。你的 Gemini API key 仅保存在内存中，刷新或移除后即清除，不写入浏览器存储。网站不内置项目密钥。"
            )}</p>
            <ol className="chat-key-steps">
              <li>{t("Visit aistudio.google.com and sign in.", "ไปที่ aistudio.google.com แล้วลงชื่อเข้าใช้", "访问 aistudio.google.com 并登录。")}</li>
              <li>{t("Choose \"Get API key\" and create one in a new project.", "เลือก \"Get API key\" และสร้างในโปรเจกต์ใหม่", "选择 \"Get API key\" 并在新项目中创建。")}</li>
              <li>{t("Copy it and paste it below.", "คัดลอกแล้ววางด้านล่าง", "复制后粘贴到下方。")}</li>
            </ol>
            <label className="chat-key-label" htmlFor="chat-gemini-key">
              {t("Gemini API key", "Gemini API key", "Gemini API 密钥")}
            </label>
            <input
              id="chat-gemini-key"
              ref={keyInputRef}
              className="chat-key-input"
              type="password"
              autoComplete="off"
              value={apiKeyDraft}
              onChange={e => setApiKeyDraft(e.target.value)}
              placeholder={t("Paste Gemini API key", "วาง Gemini API key", "粘贴 Gemini API key")}
            />
            <div className="chat-suggestions">
              <button className="chat-suggestion" onClick={persistApiKey} disabled={!apiKeyDraft.trim()}>
                {t("Use key for this session", "ใช้ key สำหรับครั้งนี้", "仅本次使用 key")}
              </button>
            </div>
          </div>
        )}
        {hasApiKey && messages.length === 0 && (
          <div className="chat-welcome">
            <p>{t(
              "Ask about city dossiers, tiers, depa designations or sources. Answers cite the published records.",
              "ถามเรื่องข้อมูลเมือง ระดับ การรับรองจาก depa หรือแหล่งข้อมูล คำตอบจะอ้างอิงข้อมูลที่เผยแพร่",
              "可询问城市档案、分级、depa 认定或数据来源。回答会引用已发布的记录。"
            )}</p>
            <div className="chat-suggestions">
              {[
                t("Which cities are Alpha tier?", "เมืองไหนเป็น Alpha?", "哪些城市是Alpha级？"),
                t("Which cities hold depa certification?", "เมืองไหนได้รับการรับรองจาก depa?", "哪些城市获得 depa 认证？"),
                t("What does a SCITI tier mean?", "ระดับของ SCITI หมายถึงอะไร?", "SCITI 分级代表什么？"),
                t("What should I check before financing a city project?", "ก่อนให้ทุนโครงการเมือง ควรตรวจอะไรบ้าง?", "为城市项目融资前应核查什么？"),
              ].map((q, i) => (
                <button key={i} className="chat-suggestion" onClick={() => { setInput(q); }}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`chat-msg chat-msg-${msg.role}`}>
            <div className="chat-msg-content">{msg.content}</div>
          </div>
        ))}
        {loading && (
          <div className="chat-msg chat-msg-assistant">
            <div className="chat-msg-content chat-typing">...</div>
          </div>
        )}
      </div>

      <div className="chat-input-row">
        <label className="visually-hidden" htmlFor="chat-message">
          {t("Ask about a city", "ถามเกี่ยวกับเมือง", "询问城市")}
        </label>
        <input
          id="chat-message"
          ref={inputRef}
          className="chat-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && send()}
          placeholder={hasApiKey ? t("Ask about any city...", "ถามเกี่ยวกับเมืองใดก็ได้...", "询问任何城市...") : t("Add your Gemini key above to use the assistant", "เพิ่ม Gemini key ด้านบนเพื่อใช้งานผู้ช่วย", "先在上方添加 Gemini key 再使用助手")}
          disabled={loading || !hasApiKey}
        />
        <button className="chat-send" onClick={send} disabled={loading || !input.trim() || !hasApiKey}>
          →
        </button>
      </div>
      {hasApiKey && (
        <div className="chat-key-foot">
          <button type="button" className="chat-remove-key" onClick={clearApiKey}>
            {t("Remove key", "ลบ key", "移除 key")}
          </button>
        </div>
      )}
    </div>
  );
}
