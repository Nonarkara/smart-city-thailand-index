import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Locale } from "./types";

const sectionIds = ["overview", "form", "analysis", "execution", "evidence", "next-steps"];

interface Props {
  labels: string[];
  children: React.ReactNode[];
  locale: Locale;
}

function sectionFromUrl() {
  const section = new URLSearchParams(window.location.search).get("section");
  return Math.max(0, sectionIds.findIndex(id => id === section));
}

/**
 * THE DOSSIER TABS
 * =================
 * Every panel is in the DOM from the start; only the active one is painted.
 *
 * The previous mechanism mounted the other four panels on `beforeprint`, in a
 * flushSync, and the print output came out half blank: Chromium takes its
 * print-to-PDF snapshot before the freshly mounted DOM has been laid out and
 * painted, so 11 of 24 pages carried their text in the content stream but
 * nothing on the page. Printing the same page a second time worked, because
 * by then the paint cache was warm — which is exactly what makes the bug
 * easy to miss and hard to believe.
 *
 * Hiding a panel with `display: none` and letting the print stylesheet turn
 * it back on means the print pass does the layout itself, with no new DOM
 * to mount. The dossier is a document: a reader who prints it should get the
 * whole document, not the one tab that happened to be open.
 */
export default function DossierTabs({ labels, children, locale }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(sectionFromUrl);

  // Back and Forward walk through the tabs the reader opened.
  useEffect(() => {
    const sync = () => setActive(sectionFromUrl());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  // Deep in one tab, a new one opens at its beginning, not at the same depth.
  // After the draw: before it, the browser re-anchors to the panel being replaced.
  const toStart = useRef(false);
  useLayoutEffect(() => {
    if (!toStart.current) return;
    toStart.current = false;
    listRef.current?.parentElement?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [active]);

  // The strip scrolls sideways on a narrow phone: the open tab is always in it.
  useEffect(() => {
    const list = listRef.current, tab = list?.children[active] as HTMLElement | undefined;
    if (list && tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [active]);

  useEffect(() => {
    const section = new URLSearchParams(window.location.search).get("section");
    if (sectionIds.some(id => id === section && id !== "overview")) {
      listRef.current?.scrollIntoView?.({ block: "start" });
    }
  }, []);

  const selectTab = (index: number, nextLens?: string | null) => {
    const isForm = sectionIds[index] === "form";
    const sameTab = index === active;
    if (sameTab && !(isForm && nextLens)) return;
    if (!sameTab) {
      setActive(index);
      const root = listRef.current?.parentElement, list = listRef.current;
      toStart.current = !!root && !!list && list.getBoundingClientRect().top > root.getBoundingClientRect().top + 1;
    }
    const url = new URL(window.location.href);
    if (index === 0) url.searchParams.delete("section");
    else url.searchParams.set("section", sectionIds[index]);
    if (isForm) {
      if (nextLens) url.searchParams.set("lens", nextLens);
    } else {
      url.searchParams.delete("lens");
    }
    if (url.href !== window.location.href) {
      window.history.pushState(window.history.state, "", url);
    }
    if (isForm && nextLens) {
      window.dispatchEvent(new CustomEvent("sciti:form-lens", { detail: nextLens }));
    }
  };

  // A link elsewhere in the dossier can open a tab: <a href="?section=form" data-dossier-tab="form">
  useEffect(() => {
    const open = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("[data-dossier-tab]");
      const index = sectionIds.indexOf(link?.getAttribute("data-dossier-tab") ?? "");
      if (index < 0 || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      const attrLens = link?.getAttribute("data-form-lens");
      const href = link?.getAttribute("href");
      const hrefLens = href ? new URL(href, window.location.href).searchParams.get("lens") : null;
      selectTab(index, attrLens || hrefLens);
      listRef.current?.scrollIntoView?.({ block: "start" });
      document.getElementById(`dossier-tab-${index}`)?.focus({ preventScroll: true });
    };
    document.addEventListener("click", open);
    return () => document.removeEventListener("click", open);
  });

  return (
    <div className="dossier-tabs">
      <div ref={listRef} className="dossier-tab-list" role="tablist" aria-label={
        locale === "th" ? "ส่วนของแฟ้มข้อมูลเมือง" :
        locale === "zh" ? "城市档案分区" :
        "City dossier sections"
      }>
        {labels.map((label, i) => (
          <button
            key={i}
            id={`dossier-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={active === i}
            aria-controls={`dossier-panel-${i}`}
            tabIndex={active === i ? 0 : -1}
            className={`dossier-tab ${active === i ? "active" : ""}`}
            onClick={() => selectTab(i)}
            onKeyDown={event => {
              const next = event.key === "ArrowRight" ? (i + 1) % labels.length
                : event.key === "ArrowLeft" ? (i + labels.length - 1) % labels.length
                : event.key === "Home" ? 0 : event.key === "End" ? labels.length - 1 : null;
              if (next === null) return;
              event.preventDefault();
              selectTab(next);
              document.getElementById(`dossier-tab-${next}`)?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="dossier-tab-panel">
        {children.map((child, index) => (
          <section
            key={index}
            id={`dossier-panel-${index}`}
            className="dossier-panel-slot"
            data-active={index === active ? "true" : "false"}
            role="tabpanel"
            aria-labelledby={`dossier-tab-${index}`}
          >
            <h2 className="dossier-panel-heading">{labels[index]}</h2>
            {child}
          </section>
        ))}
      </div>
    </div>
  );
}
