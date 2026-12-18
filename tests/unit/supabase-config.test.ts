// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [] }),
}));
const createServerClient = vi.hoisted(() => vi.fn());
vi.mock("@supabase/ssr", () => ({ createServerClient }));

import { getCurrentUser } from "@/lib/server/auth";
import { proxy } from "@/proxy";

function configure(url: string | undefined) {
  vi.stubEnv("SUPABASE_URL", url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
}

describe("Sitzungsprüfung ohne nutzbare Supabase-Konfiguration", () => {
  beforeEach(() => {
    createServerClient.mockReset();
    vi.stubEnv("SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([undefined, "  ", "[redacted]", "https://", "ftp://example.test"])(
    "behandelt %s als fehlenden Zugang, ohne den Client aufzurufen",
    async (url) => {
      configure(url);
      await expect(getCurrentUser()).resolves.toBeNull();
      const session = await proxy(
        new NextRequest("https://example.test/login"),
      );
      expect(session.status).toBe(200);
      const protectedPage = await proxy(
        new NextRequest("https://example.test/dashboard"),
      );
      expect(protectedPage.headers.get("location")).toBe(
        "https://example.test/login?next=%2Fdashboard",
      );
      const legacy = await proxy(new NextRequest("https://example.test/kurs"));
      expect(legacy.status).toBe(301);
      expect(legacy.headers.get("location")).toBe(
        "https://example.test/login?next=%2Fschulung",
      );
      expect(createServerClient).not.toHaveBeenCalled();
    },
  );

  it.each(["http://127.0.0.1:54321", "https://project.supabase.co"])(
    "prüft Sitzungen bei gültiger Konfiguration für %s",
    async (url) => {
      configure(url);
      const getUser = vi.fn(async () => ({
        data: { user: null },
        error: null,
      }));
      const getClaims = vi.fn(async () => ({
        data: { claims: { sub: "account" } },
        error: null,
      }));
      createServerClient.mockReturnValue({ auth: { getUser, getClaims } });
      await expect(getCurrentUser()).resolves.toBeNull();
      const response = await proxy(
        new NextRequest("https://example.test/dashboard"),
      );
      expect(response.status).toBe(200);
      expect(getUser).toHaveBeenCalledOnce();
      expect(getClaims).toHaveBeenCalledOnce();
    },
  );

  it("verschluckt keine anderen Fehler beim Erstellen des Clients", async () => {
    configure("https://project.supabase.co");
    createServerClient.mockImplementation(() => {
      throw new Error("unexpected");
    });
    await expect(getCurrentUser()).rejects.toThrow("unexpected");
  });
});
