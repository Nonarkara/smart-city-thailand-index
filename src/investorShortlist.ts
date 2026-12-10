export const MAX_SHORTLIST_CITIES = 5;
export const WATER_CITIES = ["phuket", "nakhon-si-thammarat"] as const;
export const WATER_TOPIC = "water-services";

export function readShortlist(query: URLSearchParams, validIds: ReadonlySet<string>) {
  return [...new Set(query.getAll("city").filter(id => validIds.has(id)))].slice(0, MAX_SHORTLIST_CITIES);
}

export function isWaterPair(ids: readonly string[]) {
  return ids.length === WATER_CITIES.length && WATER_CITIES.every(id => ids.includes(id));
}

export function shortlistParams(ids: readonly string[], water = false) {
  const query = new URLSearchParams();
  // An explicit empty basket must survive refresh.
  query.set("basket", "1");
  for (const id of ids.slice(0, MAX_SHORTLIST_CITIES)) query.append("city", id);
  if (water) query.set("topic", WATER_TOPIC);
  return query;
}

export function shortlistPath(ids: readonly string[], water = false) {
  return `/compare/?${shortlistParams(ids, water)}`;
}
