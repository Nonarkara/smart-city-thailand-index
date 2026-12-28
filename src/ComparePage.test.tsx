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

it("shows urban form and a 3D city link for placed cities, including unassessed ones, and omits them for unplaced cities", () => {
  window.history.replaceState(null, "", "/compare/?city=phuket&city=reg-amnat-charoen&city=tai-yong");
  const onNavigate = vi.fn();
  const { container } = render(<ComparePage locale="en" onNavigate={onNavigate} />);
  const columns = [...container.querySelectorAll<HTMLElement>(".compare-column")];
  expect(columns).toHaveLength(3);

  // Phuket (assessed + placed)
  expect(columns[0].querySelector(".compare-col-form")).not.toBeNull();
  fireEvent.click(within(columns[0]).getByRole("button", { name: /3D city/ }));
  expect(onNavigate).toHaveBeenLastCalledWith("/city/phuket?section=form");

  // Amnat Charoen Municipality (unassessed + placed): physical form shown, no SCITI score/tier/radar
  expect(columns[1].querySelector(".compare-col-form")).not.toBeNull();
  expect(columns[1].querySelector(".compare-radar, .compare-tier-badge, .compare-col-score-num")).toBeNull();
  fireEvent.click(within(columns[1]).getByRole("button", { name: /3D city/ }));
  expect(onNavigate).toHaveBeenLastCalledWith("/city/reg-amnat-charoen?section=form");

  // Tai Yong (unplaced): no urban form block or 3D city link
  expect(columns[2].querySelector(".compare-col-form")).toBeNull();
  expect(within(columns[2]).queryByRole("button", { name: /3D city/ })).toBeNull();
});
