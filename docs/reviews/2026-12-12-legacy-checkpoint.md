# Legacy execution checkpoint — 12 December 2026

Baseline: `3596c93` on `main`, [successful CI](https://github.com/Nonarkara/smart-city-thailand-index/actions/runs/48774688790). Both the Cloudflare alias and the public domain advertised `index-hhGIQIP3.js`, matching the main checkout's built HTML. This is an entry-asset check, not proof of every live file.

## Public tasks and system boundaries

| Task | Owner / data path | Failure or coverage |
| --- | --- | --- |
| Find a city, open shared link | Home/rankings → `routing.ts` / `App.tsx` → dossier; city OG directories plus SPA routing | Check path and city identity, not HTTP 200 alone. Preserve redirect compatibility. |
| Compare, share, read water brief | `ComparePage`, `investorShortlist.ts`, `InvestorWaterBrief`; URL carries IDs and language, including an intentionally empty basket | Existing December improvements are baseline. Round-trip with a fresh browser, invalid IDs, Back, and short phone height. |
| Read dossier or export | City registry/projection in `cityData.ts` / `cityCdp.ts`; bundled fallback; generated JSON/CSV; Cloudflare Pages Functions and research snapshot | Dossier hook explicitly hides its failed refresh. Compare consumes a fallback state; rankings and worksheet do not. Vercel handlers are an alternate-host implementation, not Cloudflare functions. |
| Select a map place | Map dashboard / rankings map → city evidence | Keep the map, attribution, geographic scope, usable selection, and list alternative. Verify loading and imagery failure in a rendered pass. |
| Print, ask, or correct | `CityCanvasPage`, `GeminiChat`, `DataFeedback`, `visitorTracking.ts`, `signalStore.ts` | Core product must not depend on optional services. Verify delivery language and configured/unavailable behavior locally; provider retention not established here. |
| Refresh or publish | Sheet sync → human review; generated artifacts → CI → CDPT → Cloudflare | [December 7 sync](https://github.com/Nonarkara/smart-city-thailand-index/actions/runs/47802247813) skipped both inputs and still printed “No data changes detected.” This batch fixes status only; no configured sources, methodology, scores, or assets changed. |

## Evidence sample

Live index and summary CSV each returned 118 records; the index contained 49 curated estimates and 69 unassessed registrations. No unassessed index record had a score, composite, tier or finance signal; no matching summary row had a composite or readiness score, and no unassessed city had a recommendation or composite fact in the 1,529-row fact export. This checks those fields, not the accuracy of every observation.

| Sample | Observed | Next check |
| --- | --- | --- |
| Phuket and Khon Kaen | The dossier API publishes provincial GPP values of ฿439,652 and ฿140,255, and evidence entries cite NESDC 2024 with matching values. Quick metrics instead say “period unverified” and link to the NESDC homepage; city CSV rows also use the general link and a seed timestamp. | Distinguish reference-period, source-release and seed/build dates. Carry the cited observation into the points of use only when publisher table, province, unit and value match. The NESDC report table was not independently reopened in this pass. |
| Phuket Tinicon Valley | Dossier uses the same ฿439,652 Phuket provincial value, without the specific dated evidence item. | Trace the record as shared provincial context, never an independent local measurement. |
| Phuket / Nakhon Si Thammarat water brief | [PWA's Phuket notice](https://www.pwa.co.th/news/view/201173) confirms a December 2 planning meeting, reported December 3, about the 2027 dry season and three reservoirs. This is planning evidence, not a service guarantee. | The Nakhon municipal notice did not resolve through the research tool during this pass; confirm it separately. Walk the rendered brief and print output before claiming parity. |
| Amnat Charoen registration | Dossier composite and GPP absent, and this registration is unassessed. | Make sure the rendered shortlist and worksheet preserve unassessed status and never substitute zero. |

## Reconciliation and next batch

- PRs #27, #28 and #30 are integrated. The Khon Kaen transport and cited-output work from closed #29 has counterparts on main. Preserve the current shortlist, map and print changes.
- Leave the legacy stash (field guide, collision audit, Bingo and CSS) and other worktrees intact. Current main contains newer Bingo and rendered-collision work. Compare residual behavior if a specific regression is found; do not replay the stash wholesale.
- Priority 1: ship accurate sync reporting. In the next data batch, reproduce and close the dated-GPP presentation mismatch; add a distinct bundled-edition state without calling an edition API a live observation feed.
- Priority 2: walk shared comparison and map-to-evidence flows. Priority 3: measure and independently review only the confirmed visual defects. No rendered MSH clearance is claimed by this checkpoint.
