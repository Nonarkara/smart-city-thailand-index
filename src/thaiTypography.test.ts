/**
 * Thai line height for the handwritten investment note.
 *
 * On 3 Dec an agent chased a reported clip by stepping the Thai note from 1.4
 * to 1.7, 1.8, 1.9 and 2.0 with !important and 4px padding, leaving two
 * competing Thai blocks. Measured on 9 Dec, the Plub Sriracha fallback inks
 * ~23px per line at 14px: 1.6 (22.4px) separates the lines; 2.0 double-spaced
 * a two-line note (60px tall instead of 45px). One rule, inside the
 * Non-Slop Thai floor of 1.5 and below double spacing.
 */
import { expect, it } from "vitest";
import fs from "node:fs";
import postcss from "postcss";

it("gives the Thai handwritten note one readable, compact line height", () => {
  const decls: { prop: string; value: string; important: boolean }[] = [];
  let rules = 0;
  postcss.parse(fs.readFileSync("src/styles.css", "utf8")).walkRules(rule => {
    if (!rule.selectors.some(s => /html\[lang="th"\]\s+\.investment-fit-note\b/.test(s))) return;
    rules++;
    rule.walkDecls(d => decls.push({ prop: d.prop, value: d.value, important: d.important }));
  });
  expect(rules, "one Thai rule for the note, not competing blocks").toBe(1);
  const lh = decls.filter(d => d.prop === "line-height");
  expect(lh).toHaveLength(1);
  expect(Number(lh[0].value)).toBeGreaterThanOrEqual(1.5);
  expect(Number(lh[0].value)).toBeLessThanOrEqual(1.7);
  expect(decls.some(d => d.important || d.prop.startsWith("padding")), "no !important or padding workaround").toBe(false);
});

it("sets Thai text in the mono stack with a Thai face before any system monospace", () => {
  let mono = "";
  postcss.parse(fs.readFileSync("src/styles.css", "utf8")).walkRules(rule => {
    if (rule.selectors.includes('html[lang="th"]')) rule.walkDecls("--mono", d => { mono = d.value; });
  });
  const faces = mono.split(",").map(f => f.trim().replace(/"/g, ""));
  const thai = faces.indexOf("IBM Plex Sans Thai");
  const firstSystemMono = faces.findIndex(f => /^(SF Mono|ui-monospace|Roboto Mono|monospace|Menlo)$/.test(f));
  expect(faces[0]).toBe("IBM Plex Mono");
  expect(thai, "a Thai face is in the Thai mono stack").toBeGreaterThan(0);
  expect(thai, "Safari must reach the Thai face before a system monospace").toBeLessThan(firstSystemMono);
});
