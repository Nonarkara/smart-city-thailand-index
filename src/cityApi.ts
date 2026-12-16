import { isRecord, isWireCity, matchesReleaseIds } from "./cityWire";
import { useEffect, useState } from "react";
import { getCityDetail, getCitySummaries, type CityDetailDTO, type CitySummaryDTO, type PublicCity } from "./cityCdp";

type LoadState<T> = {
  data: T;
  loading: boolean;
  error: string | null;
};
type DetailState = LoadState<CityDetailDTO | undefined> & { fallback?: "bundled" | "last-received" };

const isTestMode = import.meta.env.MODE === "test";
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);

const bundledCities = getCitySummaries();
const releaseIds = new Set(bundledCities.map(city => city.id));
let citySummariesCache = bundledCities;
const cityDetailCache = new Map<string, CityDetailDTO>();
let citySummariesRequest: Promise<CitySummaryDTO[]> | null = null;
const cityDetailRequests = new Map<string, Promise<CityDetailDTO>>();

function shouldFetchFromApi(): boolean {
  if (isTestMode || typeof window === "undefined") {
    return false;
  }

  return !LOCAL_HOSTNAMES.has(window.location.hostname);
}

class CityApiError extends Error {
  retryable: boolean;

  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "CityApiError";
    this.retryable = retryable;
  }
}

export function cityApiFailureIsRetryable(status: number | null): boolean {
  if (status === null) return true;
  return status === 429 || status >= 500;
}

export function isCitySummaryPayload(value: unknown): value is PublicCity<CitySummaryDTO> {
  return isWireCity(value);
}

export function isCityIndexPayload(value: unknown): value is PublicCity<CitySummaryDTO>[] {
  return Array.isArray(value) && value.length === releaseIds.size && value.every(isCitySummaryPayload)
    && matchesReleaseIds(value.map(city => city.id), releaseIds);
}

export function isCityDetailPayload(value: unknown, cityId: string): value is PublicCity<CityDetailDTO> {
  return isCitySummaryPayload(value) && value.id === cityId
    && Array.isArray(value.keyMetrics)
    && value.keyMetrics.every(metric => isRecord(metric) && typeof metric.key === "string"
      && typeof metric.value === "string" && typeof metric.sourceId === "string"
      && isRecord(metric.label) && (["en", "th", "zh"] as const).every(locale => typeof metric.label[locale] === "string"))
    && ["metricBlocks", "contextNotes", "financeRecommendations", "financeInstrumentCatalog", "evidenceItems", "dataRails"]
      .every(key => Array.isArray((value as unknown as Record<string, unknown>)[key]))
    && (value.assessmentStatus === "unassessed"
      ? (value as unknown as Record<string, unknown>).deliveryProfile === null
        && (value as unknown as Record<string, unknown>).financeProfile === null
      : isRecord((value as unknown as CityDetailDTO).deliveryProfile)
        && isRecord((value as unknown as CityDetailDTO).financeProfile)
        && (value as unknown as CityDetailDTO).financeProfile.cityId === cityId)
    && isRecord((value as unknown as CityDetailDTO).exportMetadata);
}

/**
 * Pages are written against the in-bundle shape, where an unassessed city carries labelled
 * placeholders and the UI branches on its assessment status before it reads one. The wire
 * format deliberately has no such numbers, so put the bundle's own back; nothing is invented.
 */
export function restoreUnassessed<T extends CitySummaryDTO>(city: PublicCity<T>): T {
  if (city.assessmentStatus !== "unassessed") return city as unknown as T;
  const local = getCityDetail(city.id);
  if (!local) throw new CityApiError(`No local record for unassessed city ${city.id}`, false);
  const restored = {
    ...city,
    scores: local.scores,
    compositeScore: local.compositeScore,
    tier: local.tier,
    financeSignal: local.financeSignal,
  } as unknown as Record<string, unknown>;
  if ("financeProfile" in restored) {
    restored.financeProfile = local.financeProfile;
    restored.deliveryProfile = local.deliveryProfile;
    restored.financeRecommendations = local.financeRecommendations;
  }
  return restored as unknown as T;
}

async function fetchJsonOnce<T>(url: string, validate: (value: unknown) => value is T, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      signal,
      headers: {
        Accept: "application/json",
      },
    });
  } catch (error) {
    throw new CityApiError(error instanceof Error ? error.message : "Network error", true);
  }

  if (!response.ok) {
    throw new CityApiError(`Request failed: ${response.status}`, cityApiFailureIsRetryable(response.status));
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) {
    throw new CityApiError("API returned a non-JSON response", false);
  }

  let rawEnvelope: unknown;
  try {
    rawEnvelope = await response.json();
  } catch {
    throw new CityApiError("API returned malformed JSON", false);
  }

  if (typeof rawEnvelope !== "object" || rawEnvelope === null || !("success" in rawEnvelope)) {
    throw new CityApiError("API returned malformed payload", false);
  }

  const envelope = rawEnvelope as { success: boolean; data: T; error?: string };
  if (envelope.success === false) {
    throw new CityApiError(envelope.error || "API returned failure state", false);
  }

  if (envelope.success !== true || !validate(envelope.data)) {
    throw new CityApiError("API returned malformed payload", false);
  }
  return envelope.data;
}

async function fetchJson<T>(urls: string[], validate: (value: unknown) => value is T, signal?: AbortSignal): Promise<T> {
  let lastError: Error | null = null;

  for (const url of urls) {
    let retries = 2;
    let backoff = 300;

    for (;;) {
      if (signal?.aborted) throw new CityApiError("Dossier request timed out", false);
      try {
        return await fetchJsonOnce<T>(url, validate, signal);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error("API request failed");
        const retryable = error instanceof CityApiError && error.retryable;
        if (signal?.aborted || !retryable || retries <= 0) break;
        retries -= 1;
        await new Promise(resolve => setTimeout(resolve, backoff));
        backoff *= 2;
      }
    }
  }

  throw lastError ?? new Error("API request failed");
}

async function loadCitySummaries(): Promise<CitySummaryDTO[]> {
  if (!shouldFetchFromApi()) {
    return citySummariesCache;
  }

  if (citySummariesRequest) {
    return citySummariesRequest;
  }

  citySummariesRequest = fetchJson<PublicCity<CitySummaryDTO>[]>(["/api/cities", "/api-static/cities.json"], isCityIndexPayload)
    .then(payload => payload.map(city => restoreUnassessed<CitySummaryDTO>(city)))
    .then(data => {
      citySummariesCache = data;
      return data;
    })
    .finally(() => {
      citySummariesRequest = null;
    });

  return citySummariesRequest;
}

async function loadCityDetail(cityId: string): Promise<CityDetailDTO> {
  if (!shouldFetchFromApi()) {
    const localDetail = cityDetailCache.get(cityId) ?? getCityDetail(cityId);
    if (!localDetail) {
      throw new Error(`City detail not found for ${cityId}`);
    }
    return localDetail;
  }

  const pending = cityDetailRequests.get(cityId);
  if (pending) {
    return pending;
  }

  const request = fetchJson<PublicCity<CityDetailDTO>>([
    `/api/cities/${encodeURIComponent(cityId)}`,
    `/api-static/cities/${encodeURIComponent(cityId)}.json`,
  ], (value): value is PublicCity<CityDetailDTO> => isCityDetailPayload(value, cityId), AbortSignal.timeout(8_000))
    .then(payload => restoreUnassessed<CityDetailDTO>(payload))
    .then(data => {
      cityDetailCache.set(cityId, data);
      return data;
    })
    .finally(() => {
      cityDetailRequests.delete(cityId);
    });

  cityDetailRequests.set(cityId, request);
  return request;
}

export function getLocalCitySummaries(): CitySummaryDTO[] {
  return citySummariesCache;
}

export function getLocalCityDetail(cityId: string): CityDetailDTO | undefined {
  return cityDetailCache.get(cityId) ?? getCityDetail(cityId);
}

export function useCitySummaries(): LoadState<CitySummaryDTO[]> {
  const [state, setState] = useState<LoadState<CitySummaryDTO[]>>({
    data: citySummariesCache,
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!shouldFetchFromApi()) return;

    let cancelled = false;

    const refresh = () => loadCitySummaries()
      .then(data => {
        if (cancelled) return;
        setState({ data, loading: false, error: null });
      })
      .catch(error => {
        if (cancelled) return;
        console.warn("API failure, falling back to local data:", error.message);
        // Fallback to local data is already the initial state, so we just stop loading
        setState(current => ({
          ...current,
          loading: false,
          error: "fallback",
        }));
      });

    void refresh();
    window.addEventListener("online", refresh);
    return () => {
      window.removeEventListener("online", refresh);
      cancelled = true;
    };
  }, []);

  return state;
}

export function useCityDetail(cityId: string): DetailState {
  const initial = {
    data: getLocalCityDetail(cityId),
    loading: false,
    error: null,
  };
  const [state, setState] = useState<DetailState & { cityId: string }>({ ...initial, cityId });

  useEffect(() => {
    if (!cityId || !shouldFetchFromApi()) return;

    let cancelled = false;

    const refresh = () => loadCityDetail(cityId)
      .then(data => {
        if (cancelled) return;
        setState({ cityId, data, loading: false, error: null });
      })
      .catch(() => {
        if (cancelled) return;
        const lastReceived = cityDetailCache.get(cityId);
        setState({
          cityId,
          data: lastReceived ?? getCityDetail(cityId),
          loading: false,
          error: "fallback",
          fallback: lastReceived ? "last-received" : "bundled",
        });
      });

    void refresh();
    window.addEventListener("online", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("online", refresh);
    };
  }, [cityId]);

  return state.cityId === cityId ? state : initial;
}
