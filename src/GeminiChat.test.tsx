import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import GeminiChat from "./GeminiChat";
import { getCitySummaries } from "./cityCdp";

vi.mock("./cityApi", () => ({ useCitySummaries: () => ({ data: [] }) }));

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("removes legacy keys and sends session credentials only in a header", async () => {
  Object.defineProperty(HTMLElement.prototype, "scrollTo", { value: vi.fn(), configurable: true });
  localStorage.setItem("smart-city-thailand-gemini-key", "legacy-test-key");
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ candidates: [{ content: { parts: [{ text: "Test response" }] } }] }),
  });
  vi.stubGlobal("fetch", fetchMock);
  const { unmount } = render(<GeminiChat locale="en" />);
  expect(localStorage.getItem("smart-city-thailand-gemini-key")).toBeNull();
  fireEvent.click(screen.getByTitle("Ask about Thai smart cities"));
  fireEvent.change(screen.getByLabelText("Gemini API key"), { target: { value: "session-test-key" } });
  fireEvent.click(screen.getByText("Use key for this session"));
  expect(localStorage.length).toBe(0);
  fireEvent.change(screen.getByPlaceholderText("Ask about any city..."), { target: { value: "Show sources" } });
  fireEvent.keyDown(screen.getByPlaceholderText("Ask about any city..."), { key: "Enter" });
  await waitFor(() => expect(screen.getByText("Test response")).toBeInTheDocument());
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
  expect(options.headers["x-goog-api-key"]).toBe("session-test-key");
  const prompt = JSON.parse(options.body).system_instruction.parts[0].text;
  const cities = getCitySummaries();
  expect(prompt).toContain(`SCITI DOSSIERS IN THIS DATASET (${cities.length})`);
  for (const city of cities) {
    expect(prompt).toContain(`https://sciti.nonarkara.org/city/${city.id}/`);
  }
  const unassessed = cities.find(city => city.assessmentStatus === "unassessed")!;
  const unassessedRow = prompt.split("\n").find((row: string) => row.endsWith(`/city/${unassessed.id}/`));
  expect(unassessedRow).toContain("unassessed proposal; no score or tier");
  expect(unassessedRow).not.toContain("/100");
  expect(prompt).toMatch(/curated composite 72\.6\/100, tier alpha; locally verified: no/i);
  expect(prompt).toMatch(/\[certified-cities\].*2026-01-01.*https:\/\/www\.depa\.or\.th/);
  expect(prompt).not.toMatch(/49 cities tracked|112,000|flood fatalities|recommend from the/i);
  fireEvent.click(screen.getByText("Remove key"));
  expect(screen.getByLabelText("Gemini API key")).toHaveValue("");
  expect(screen.queryByText("Test response")).not.toBeInTheDocument();
  unmount();
});
