import { fireEvent, render, screen } from "@testing-library/react";
import TopbarNav from "./TopbarNav";

it("closes a compact submenu before restoring desktop navigation", () => {
  const props = { locale: "en" as const, currentKind: "home" as const, onNavigate: vi.fn(), onClose: vi.fn() };
  const { rerender } = render(<TopbarNav {...props} mobileOpen />);
  const cities = screen.getByRole("button", { name: "Cities", exact: true });
  fireEvent.click(cities);
  expect(cities).toHaveAttribute("aria-expanded", "true");
  rerender(<TopbarNav {...props} mobileOpen={false} />);
  expect(cities).toHaveAttribute("aria-expanded", "false");
  // Ordinary desktop clicks still open and close destinations.
  fireEvent.click(cities);
  expect(cities).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(cities);
  expect(cities).toHaveAttribute("aria-expanded", "false");
});

it("uses disclosure navigation, not an application menu without arrow-key support", () => {
  const { container } = render(<TopbarNav locale="en" currentKind="home" onNavigate={vi.fn()} onClose={vi.fn()} mobileOpen={false} />);
  // Menu roles promise arrow-key navigation this site does not implement, and
  // the city picker inside the bar is not a menu item.
  expect(container.querySelector('[role="menubar"], [role="menu"], [role="menuitem"], [aria-haspopup="menu"]')).toBeNull();
  const cities = screen.getByRole("button", { name: "Cities", exact: true });
  fireEvent.click(cities);
  expect(screen.getByRole("group", { name: "Cities" })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(cities).toHaveAttribute("aria-expanded", "false");
});
