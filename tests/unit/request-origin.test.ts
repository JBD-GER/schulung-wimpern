// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { assertSameOrigin } from "@/lib/server/http";

const loopback = "127.0.0.1:3141";
function request({
  origin = `http://${loopback}`,
  host = loopback,
  fetchSite = "same-origin",
  url = "http://localhost:3141",
} = {}) {
  const headers = new Headers({ origin, host });
  if (fetchSite) headers.set("sec-fetch-site", fetchSite);
  return new Request(`${url}/api/auth/login`, { method: "POST", headers });
}

describe("Origin-Prüfung bei Next.js-Entwicklung", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("erkennt den vom lokalen Next-Server normalisierten Loopback-Host", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(() => assertSameOrigin(request())).not.toThrow();
  });

  it.each([
    { fetchSite: "cross-site" },
    { fetchSite: "same-site" },
    { fetchSite: "" },
    { host: "127.0.0.1:3142" },
    { host: "localhost:3141" },
    { origin: "http://127.0.0.1:3142" },
    { origin: "https://127.0.0.1:3141" },
    { origin: "http://example.test:3141", host: "example.test:3141" },
    { url: "http://example.test:3141" },
  ])(
    "blockiert unpassende Header auch im Entwicklungsmodus ($origin, $host, $fetchSite, $url)",
    (options) => {
      vi.stubEnv("NODE_ENV", "development");
      expect(() => assertSameOrigin(request(options))).toThrow(
        expect.objectContaining({ status: 403, code: "csrf_rejected" }),
      );
    },
  );

  it("macht in Produktion keine Ausnahme und erhält den normalen Same-Origin-Zugriff", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(() => assertSameOrigin(request())).toThrow(
      expect.objectContaining({ status: 403 }),
    );
    expect(() =>
      assertSameOrigin(
        request({
          origin: "https://example.test",
          url: "https://example.test",
          host: "example.test",
        }),
      ),
    ).not.toThrow();
  });
});
