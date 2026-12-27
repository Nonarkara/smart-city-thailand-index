import { expect, it } from "vitest";
import { allCities } from "./cityData";
import { getCityDetail, INSTRUMENT_NAME_ZH } from "./cityCdp";

// Chinese finance cards shipped with whole English sentences inside them (28 Dec 2026).
it("no Chinese finance text carries an English sentence", () => {
  for (const city of allCities) {
    for (const card of getCityDetail(city.id)!.financeRecommendations) {
      expect(INSTRUMENT_NAME_ZH[card.instrumentId], card.instrumentId).toBeTruthy();
      for (const text of [card.reasonSummary.zh, card.whyNow.zh, card.nextStep.zh, card.publicFundingRole.zh, card.privateCapitalRole.zh])
        expect(text, `${city.id}/${card.instrumentId}`).not.toMatch(/[A-Za-z]+(?: [a-z]+){3,}/);
    }
  }
});
