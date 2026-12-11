import { useState } from "react";
import { translate } from "./cityPresentation";
import type { Locale } from "./types";

export default function CopyCompareLink({ locale, url }: { locale: Locale; url: string }) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "unavailable">("idle");
  const t = (copy: Record<Locale, string>) => translate(locale, copy);
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("unavailable");
    }
  }

  return <>
    <button type="button" className="filter-chip" onClick={copyLink}>
      {t({ en: "Copy link", th: "คัดลอกลิงก์", zh: "复制链接" })}
    </button>
    <span role="status" className="investor-water-copy-status">
      {copyStatus === "copied" && t({ en: "Link copied", th: "คัดลอกลิงก์แล้ว", zh: "链接已复制" })}
    </span>
    {copyStatus === "unavailable" && <input
      className="investor-water-copy-field"
      aria-label={t({ en: "Shareable comparison link", th: "ลิงก์เปรียบเทียบสำหรับแชร์", zh: "可分享的对比链接" })}
      value={url}
      readOnly
      ref={field => field?.focus()}
      onFocus={event => event.currentTarget.select()}
    />}
  </>;
}
