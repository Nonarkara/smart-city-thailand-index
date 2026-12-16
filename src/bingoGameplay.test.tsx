import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ScitiBingoPage from "./ScitiBingoPage";

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0.123456);
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: false, addEventListener() {}, removeEventListener() {},
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const cards = () => Array.from(document.querySelectorAll<HTMLButtonElement>(".bingo-cell"));
const answer = (card: HTMLButtonElement) => card.querySelector(".bingo-back-label")?.textContent;
const call = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("Bingo answers and round ownership", () => {
  it("uses term emoji without exposing the category to assistive technology before a guess", () => {
    render(<ScitiBingoPage locale="en" />);
    const terms = cards().filter(card => answer(card));
    expect(terms).toHaveLength(24);
    for (const card of terms) {
      const emoji = card.querySelector(".bingo-cell-emoji");
      expect(emoji?.textContent).toMatch(/\p{Extended_Pictographic}/u);
      expect(emoji).toHaveAttribute("aria-hidden", "true");
      expect(card).not.toHaveAttribute("style");
      expect(card).not.toHaveAccessibleName(/· Smart /);
      expect(card.querySelector(".bingo-card-back")).toHaveAttribute("aria-hidden", "true");
    }
    expect(screen.getByRole("button", { name: "Free cell" })).toBeDisabled();
  });

  it("discards the old wrong-flip timer without dismissing a newer round's answer", () => {
    render(<ScitiBingoPage locale="en" />);
    const wrongGuess = () => {
      const card = cards().find(card => answer(card) && answer(card) !== "Smart Mobility")!;
      fireEvent.click(card);
      expect(card).toHaveClass("bingo-cell-wrong");
      expect(card.querySelector(".bingo-card-back")).toHaveAttribute("aria-hidden", "false");
      expect(screen.getByRole("status")).toHaveTextContent("not the current call");
      return card;
    };
    call("Smart Mobility");
    wrongGuess();
    tick(1000);
    fireEvent.click(screen.getByRole("button", { name: /New Card/ }));
    call("Smart Mobility");
    expect(cards().filter(card => !card.disabled)).toHaveLength(24);
    const newGuess = wrongGuess();
    tick(510);
    expect(newGuess).toHaveClass("bingo-cell-wrong");
    tick(990);
    expect(newGuess).not.toHaveClass("bingo-cell-wrong");
    expect(newGuess).toBeEnabled();
  });

  it.each([
    ["row", [0, 1, 2, 3, 4]],
    ["column", [0, 5, 10, 15, 20]],
    ["diagonal", [0, 6, 12, 18, 24]],
    ["reverse diagonal", [4, 8, 12, 16, 20]],
  ])("keeps correct cards open and wins on a completed %s", (_, line) => {
    render(<ScitiBingoPage locale="en" />);
    const selected = line.map(index => cards()[index]).filter(card => answer(card));
    for (const name of new Set(selected.map(answer))) {
      call(name!);
      for (const card of selected.filter(card => answer(card) === name)) {
        fireEvent.click(card);
        expect(card).toHaveAttribute("aria-pressed", "true");
        expect(card).toHaveAccessibleName(new RegExp(name!));
      }
    }
    expect(screen.getByRole("button", { name: "Play again" })).toBeVisible();
  });
});
