import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import DossierTabs from "./DossierTabs";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

/**
 * The contract changed on purpose. The panels used to be mounted by a
 * `beforeprint` handler, and Chromium's print-to-PDF snapshot then landed
 * before the freshly mounted DOM had painted — 11 of 24 pages came out
 * blank. The panels now live in the DOM from the start and the print
 * stylesheet reveals them, so the test asserts THAT: everything present,
 * one panel active on screen.
 */
it("keeps every panel in the DOM and marks exactly one active", () => {
  render(
    <DossierTabs locale="en" labels={["Overview", "Evidence"]}>
      {[<p key="a">Overview content</p>, <p key="b">Evidence content</p>]}
    </DossierTabs>,
  );
  const slots = document.querySelectorAll(".dossier-panel-slot");
  expect(slots).toHaveLength(2);
  expect(screen.getByText("Overview content")).toBeTruthy();
  expect(screen.getByText("Evidence content")).toBeTruthy();
  expect(slots[0].getAttribute("data-active")).toBe("true");
  expect(slots[1].getAttribute("data-active")).toBe("false");
});

it("names each panel after its tab, so a printed page says what it is", () => {
  render(
    <DossierTabs locale="en" labels={["Overview", "Evidence"]}>
      {[<p key="a">Overview content</p>, <p key="b">Evidence content</p>]}
    </DossierTabs>,
  );
  const headings = [...document.querySelectorAll(".dossier-panel-heading")].map(h => h.textContent);
  expect(headings).toEqual(["Overview", "Evidence"]);
});

it("moves the active mark when another tab is chosen", () => {
  render(
    <DossierTabs locale="en" labels={["Overview", "Evidence"]}>
      {[<p key="a">Overview content</p>, <p key="b">Evidence content</p>]}
    </DossierTabs>,
  );
  fireEvent.click(screen.getByRole("tab", { name: "Evidence" }));
  const slots = document.querySelectorAll(".dossier-panel-slot");
  expect(slots[0].getAttribute("data-active")).toBe("false");
  expect(slots[1].getAttribute("data-active")).toBe("true");
});

it("supports arrow-key navigation with focus following the selected tab",()=>{
  render(<DossierTabs locale="en" labels={["Overview","Evidence"]}>{[<p key="a">A</p>,<p key="b">B</p>]}</DossierTabs>);
  fireEvent.keyDown(screen.getByRole("tab",{name:"Overview"}),{key:"ArrowRight"});
  expect(screen.getByRole("tab",{name:"Evidence"})).toHaveAttribute("aria-selected","true");
  expect(screen.getByRole("tab",{name:"Evidence"})).toHaveFocus();
});


it("opens the Evidence section from a copied dossier URL", () => {
  window.history.replaceState(null, "", "/city/phuket/?section=evidence");
  const labels = ["Overview", "3D city", "Analysis", "Execution", "Evidence", "Next Steps"];
  render(<DossierTabs locale="en" labels={labels}>
    {labels.map(label => <p key={label}>{label} content</p>)}
  </DossierTabs>);
  expect(screen.getByRole("tab", { name: "Evidence" })).toHaveAttribute("aria-selected", "true");
  fireEvent.click(screen.getByRole("tab", { name: "Overview" }));
  expect(window.location.search).toBe("");
});

it("Back returns to the previous tab instead of leaving the city", async () => {
  window.history.replaceState(null, "", "/city/phuket");
  const labels = ["Overview", "3D city", "Analysis", "Execution", "Evidence", "Next Steps"];
  render(<DossierTabs locale="en" labels={labels}>{labels.map(label => <p key={label}>{label} content</p>)}</DossierTabs>);
  fireEvent.click(screen.getByRole("tab", { name: "Execution" }));
  fireEvent.click(screen.getByRole("tab", { name: "Evidence" }));
  window.history.back();
  await waitFor(() => expect(screen.getByRole("tab", { name: "Execution" })).toHaveAttribute("aria-selected", "true"));
  expect(window.location.search).toBe("?section=execution");
});

it("opens the 3D city tab directly on the requested lens and emits sciti:form-lens", () => {
  window.history.replaceState(null, "", "/city/phuket");
  const seen: string[] = [];
  const onLens = (event: Event) => seen.push((event as CustomEvent<string>).detail);
  window.addEventListener("sciti:form-lens", onLens);
  try {
    const labels = ["Overview", "3D city", "Analysis", "Execution", "Evidence", "Next Steps"];
    render(
      <DossierTabs locale="en" labels={labels}>
        {[
          <a key="door" href="?section=form&lens=walk" data-dossier-tab="form" data-form-lens="walk">On foot →</a>,
          <p key="form">3D content</p>,
          <p key="a">Analysis</p>,
          <p key="e">Execution</p>,
          <p key="v">Evidence</p>,
          <p key="n">Next Steps</p>,
        ]}
      </DossierTabs>,
    );
    fireEvent.click(screen.getByRole("link", { name: "On foot →" }));
    expect(screen.getByRole("tab", { name: "3D city" })).toHaveAttribute("aria-selected", "true");
    expect(window.location.search).toBe("?section=form&lens=walk");
    expect(seen).toEqual(["walk"]);
  } finally {
    window.removeEventListener("sciti:form-lens", onLens);
  }
});
