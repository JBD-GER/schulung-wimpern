import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/client/funnel", () => ({ funnelStep: vi.fn() }));

import { ContactForm } from "@/components/marketing/contact-form";
import { funnelStep } from "@/lib/client/funnel";

describe("Kursanfragen", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it.each([
    ["course", 201, true, "/kontakt", true],
    ["course", 200, true, "/kontakt", false],
    ["course", 201, false, "/kontakt", false],
    ["course", 500, false, "/kontakt", false],
    ["course", 201, true, "/dashboard", false],
    ["checkout", 201, true, "/kontakt", false],
    ["certificate", 201, true, "/kontakt", false],
    ["access", 201, true, "/kontakt", false],
    ["other", 201, true, "/kontakt", false],
  ] as const)(
    "prüft Thema %s, HTTP %i, ok %s und Seite %s vor dem Zurücksetzen",
    async (topic, status, ok, path, shouldTrack) => {
      window.history.replaceState(null, "", path);
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            Response.json({ ok, message: "Antwort" }, { status }),
          ),
      );
      render(<ContactForm />);
      const field = screen.getByRole<HTMLSelectElement>("combobox");
      fireEvent.change(field, { target: { value: topic } });
      fireEvent.submit(field.form!);
      expect(await screen.findByText("Antwort")).toBeVisible();
      expect(field).toHaveValue(ok ? "" : topic);
      if (shouldTrack) {
        expect(funnelStep).toHaveBeenCalledExactlyOnceWith(
          "swv_course_inquiry",
        );
      } else {
        expect(funnelStep).not.toHaveBeenCalled();
      }
    },
  );
});
