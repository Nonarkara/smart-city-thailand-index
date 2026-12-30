import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getLaborForceScope, getPopulationDensityPerKm2, getResolvedPopulationThousand } from "./adminBaselines";
import { allCities } from "./cityData";
import { getCityLeadPhoto } from "./cityHeritage";

describe("claims that must stay true on public pages", () => {
  it("never divides one municipality's people by a whole province", () => {
    for (const id of ["tai-yong", "samyan", "cmu-smart-city", "hat-yai"]) {
      expect(getPopulationDensityPerKm2(allCities.find(c => c.id === id)!).value, id).toBeUndefined();
    }
    expect(getPopulationDensityPerKm2(allCities.find(c => c.id === "phuket")!).value).toBeGreaterThan(700);
  });

  it("does not infer city workforce coverage from a plausible population ratio", () => {
    const city = allCities.find(c => c.id === "phuket")!;
    expect(city.metrics.laborForce!).toBeLessThan(getResolvedPopulationThousand(city).value!);
    expect(getLaborForceScope(city)).toBeNull();
    expect(getLaborForceScope(allCities.find(c => c.id === "samyan")!)).toBe("province");
  });

  it("shows an unmapped city a picture of its own province, not a regional stand-in", () => {
    for (const city of allCities.filter(c => c.status === "registered")) expect(getCityLeadPhoto(city).culturalHero, city.id).toBeDefined();
  });

  it("does not claim zero flood deaths in Nakhon Si Thammarat", () => {
    for (const file of ["KnowledgePage.tsx", "ShowcasePage.tsx", "cityMedia.ts"]) {
      expect(readFileSync(`src/${file}`, "utf8"), file).not.toMatch(/zero fatalit|0 flood fatal|absolute zero|ไม่มีผู้เสียชีวิต|零死亡|零伤亡/i);
    }
  });
});
