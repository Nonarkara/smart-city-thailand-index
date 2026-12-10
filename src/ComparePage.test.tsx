import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import ComparePage from "./ComparePage";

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
