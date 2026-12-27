import { expect, it } from "vitest";
import { DEPA_OFFICIAL } from "./depaOfficialData";
import { OFFICIAL_PLAN_I18N } from "./officialPlanI18n";

it("gives every certified plan a Thai and Chinese line for each English project", () => {
  for (const [id, record] of Object.entries(DEPA_OFFICIAL)) {
    const text = OFFICIAL_PLAN_I18N[id];
    expect(text, id).toBeTruthy();
    expect([text.th.length, text.zh.length], id).toEqual([record.keyProjects.length, record.keyProjects.length]);
    expect(Boolean(text.brand), id).toBe(Boolean(record.brandline));
  }
});
