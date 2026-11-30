import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RankingsPage from "./RankingsPage";

describe("RankingsPage", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));
  it("re-ranks the directory when a different preset lens is selected", async () => {
    const user = userEvent.setup();
    const { container } = render(<RankingsPage locale="en" onNavigate={vi.fn()} />);

    const firstRowBefore = container.querySelectorAll(".rank-row-link")[0];
    expect(firstRowBefore).not.toBeUndefined();
    const initialText = firstRowBefore?.textContent ?? "";

    await user.selectOptions(screen.getByRole("combobox", { name: "Choose a purpose" }), screen.getByRole("option", { name: "Economy & digital" }));

    const firstRowAfter = container.querySelectorAll(".rank-row-link")[0];
    expect(firstRowAfter?.textContent).not.toBe(initialText);
  });

  it("states where each ranked city peaks and where it is weak, not seven near-identical bars", () => {
    const { container } = render(<RankingsPage locale="en" onNavigate={vi.fn()} />);

    const firstRow = container.querySelector(".rank-row-link");
    expect(firstRow).not.toBeNull();
    // Among the top ten the pillar gaps are 2-6 points: bars cannot be told apart and cost a line per row.
    expect(firstRow?.querySelector(".rank-pillar-bar, .rank-pillar-bars")).not.toBeInTheDocument();
    const extremes = firstRow?.querySelector(".rank-row-extremes");
    expect(extremes?.querySelectorAll(".rank-extreme")).toHaveLength(2);
    // The seven values are not lost: they remain on hover and for screen readers.
    const label = extremes?.getAttribute("aria-label") ?? "";
    expect(label).toMatch(/Strongest pillar .+ \d+; weakest .+ \d+/);
    for (const pillar of ["Livability", "Economy", "Safety", "Wellbeing", "Environment", "Hospitality", "Digital"]) expect(label).toContain(pillar);
    expect(extremes?.getAttribute("title")).toBe(label);
  });

  it("keeps registry records searchable without assigning a rank or score", async () => {
    const user = userEvent.setup();
    const { container } = render(<RankingsPage locale="en" onNavigate={vi.fn()} />);
    await user.type(screen.getByRole("searchbox", { name: "Search" }), "Amnat Charoen");
    const row = container.querySelector('.rank-row-link[href*="reg-amnat-charoen"]');
    expect(row?.querySelector(".rank-row-score")).toHaveTextContent("Unassessed");
    expect(row?.querySelector(".rank-row-num")).toHaveTextContent("—");
    expect(row?.querySelector(".rank-row-pct, .rank-row-tier, .rank-row-fingerprint")).toBeNull();
  });

  it("enters compare view after selecting cities in compare mode", async () => {
    const user = userEvent.setup();
    const { container } = render(<RankingsPage locale="en" onNavigate={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Compare mode" }));
    const rankLinks = Array.from(container.querySelectorAll(".rank-row-link")) as HTMLAnchorElement[];
    await user.click(rankLinks.find(link => /phuket smart city/i.test(link.textContent ?? "")) as HTMLAnchorElement);
    await user.click(rankLinks.find(link => /samyan smart city/i.test(link.textContent ?? "")) as HTMLAnchorElement);

    expect(screen.getByText("2 selected")).toBeInTheDocument();

    await user.click(container.querySelector(".compare-launch-bar .btn-primary") as HTMLButtonElement);

    expect(screen.getByRole("button", { name: /back to directory/i })).toBeInTheDocument();
    // ComparisonGrid is lazy-loaded — wait for the chunk to resolve through
    // Suspense. The default 1s budget is not enough for a dynamic import on
    // a loaded CI machine: the chunk resolves, the assertion is simply asked
    // before it arrives. 10s still fails fast if the chunk never lands.
    await waitFor(() => expect(container.querySelectorAll(".compare-city-card")).toHaveLength(2), { timeout: 10000 });
    expect(screen.getAllByText(/phuket smart city/i)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/samyan smart city/i)[0]).toBeInTheDocument();

    // Leaving compare mode clears the shortlist and returns to the directory.
    await user.click(screen.getByRole("button", { name: "Exit compare mode" }));
    expect(screen.queryByRole("button", { name: /back to directory/i })).not.toBeInTheDocument();
    expect(container.querySelector(".compare-city-card")).toBeNull();
    expect(container.querySelectorAll(".rank-row-link").length).toBeGreaterThan(0);
  });

  it("opens the directory from a compare link that names fewer than two cities", () => {
    window.history.replaceState(null, "", "/rankings?view=compare&city=phuket");
    const { container } = render(<RankingsPage locale="en" onNavigate={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /back to directory/i })).not.toBeInTheDocument();
    expect(container.querySelectorAll(".rank-row-link").length).toBeGreaterThan(0);
  });
});
