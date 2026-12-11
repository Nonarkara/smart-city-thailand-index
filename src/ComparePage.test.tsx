import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ComparePage from "./ComparePage";
import { shortlistPath, WATER_CITIES } from "./investorShortlist";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

it("finds an unassessed place without giving it a score, tier or radar", () => {
  const { container } = render(<ComparePage locale="en" onNavigate={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /Add city/ }));
  fireEvent.change(screen.getByPlaceholderText("Search city or province..."), {
    target: { value: "Amnat Charoen Municipality" },
  });
  const picker = screen.getByRole("button", { name: /Amnat Charoen Municipality/ });
  expect(picker).toHaveTextContent("Unassessed");
  fireEvent.click(picker);
  const column = container.querySelector<HTMLElement>(".compare-column:last-child")!;
  expect(within(column).getByText("Unassessed")).toBeVisible();
  expect(column.querySelector(".compare-radar, .compare-tier-badge, .compare-col-score-num")).toBeNull();
  expect(container.querySelectorAll(".compare-radar")).toHaveLength(3);
});

it("restores the exact water pair across remount and locale changes", () => {
  window.history.replaceState(null, "", shortlistPath(WATER_CITIES, true));
  const onNavigate = vi.fn();
  const view = render(<ComparePage locale="en" onNavigate={onNavigate} />);
  expect(screen.getAllByRole("columnheader").map(cell => cell.textContent)).toEqual(["Phuket", "Nakhon Si Thammarat"]);
  fireEvent.click(screen.getByRole("button", { name: "Full comparison" }));
  expect(screen.getByRole("heading", { name: "Compare cities side by side" })).toBeVisible();
  view.unmount();
  render(<ComparePage locale="th" onNavigate={onNavigate} />);
  expect(screen.getAllByRole("columnheader").map(cell => cell.textContent)).toEqual(["ภูเก็ต", "นครศรีธรรมราช"]);
  expect(new URLSearchParams(window.location.search).getAll("city")).toEqual(WATER_CITIES);
});

it("rejects unknown IDs and preserves an intentionally empty compare basket", () => {
  window.history.replaceState(null, "", "/compare/?city=phuket&city=phuket&city=unknown");
  const { container } = render(<ComparePage locale="en" onNavigate={vi.fn()} />);
  expect(container.querySelectorAll(".compare-column")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Remove Phuket Smart City" }));
  expect(container.querySelectorAll(".compare-column")).toHaveLength(0);
  expect(window.location.search).toBe("?basket=1&lang=en");
});
