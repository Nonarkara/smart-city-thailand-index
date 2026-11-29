import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_SCITI_TRACKING_URL", "https://analytics.example.test/visit");
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("optional visitor tracking", () => {
  it("reserves the session before the first network step resolves", async () => {
    let finishLookup: (response: Response) => void = () => {};
    const lookup = new Promise<Response>(resolve => { finishLookup = resolve; });
    const request = vi.fn()
      .mockReturnValueOnce(lookup)
      .mockResolvedValue(new Response());
    vi.stubGlobal("fetch", request);

    const { trackVisitor } = await import("./visitorTracking");
    const first = trackVisitor("/");
    const second = trackVisitor("/rankings");
    expect(request).toHaveBeenCalledTimes(1);
    finishLookup(Response.json({ country_name: "Thailand" }));
    await Promise.all([first, second]);
    expect(request).toHaveBeenCalledTimes(3);
    await trackVisitor("/map");
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("skips the lookup when browser storage is denied", async () => {
    vi.spyOn(sessionStorage, "setItem").mockImplementation(() => {
      throw new DOMException("Storage is unavailable", "SecurityError");
    });
    const request = vi.fn();
    vi.stubGlobal("fetch", request);

    const { trackVisitor } = await import("./visitorTracking");
    await expect(trackVisitor("/")).resolves.toBeUndefined();
    expect(request).not.toHaveBeenCalled();
  });

  it("skips the lookup when Global Privacy Control is enabled", async () => {
    const browser = new Proxy(navigator, {
      get(target, key) {
        return key === "globalPrivacyControl" ? true : Reflect.get(target, key, target);
      },
    });
    vi.stubGlobal("navigator", browser);
    const request = vi.fn();
    vi.stubGlobal("fetch", request);

    const { trackVisitor } = await import("./visitorTracking");
    await trackVisitor("/");
    expect(request).not.toHaveBeenCalled();
  });
});
