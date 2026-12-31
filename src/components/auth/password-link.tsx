"use client";

import { CheckCircle2, LoaderCircle, Mail } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function usePasswordLink() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function send(email: string) {
    if (status !== "idle") return;
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(15_000),
      });
      if (response.ok && (await response.json()).ok === true) {
        setStatus("sent");
        return;
      }
      setError(
        response.status === 429
          ? "Du hast schon mehrere Links angefordert. Prüfe dein Postfach oder versuche es später erneut."
          : "Wir konnten dir den Link gerade nicht senden. Bitte versuche es später noch einmal.",
      );
    } catch {
      setError("Prüfe deine Internetverbindung und versuche es erneut.");
    }
    setStatus("idle");
  }

  return { send, status, error };
}

export function WelcomePasswordLink({ email }: { email: string }) {
  const { send, status, error } = usePasswordLink();
  const sent = status === "sent";
  const sending = status === "sending";

  return (
    <aside className="mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0 text-sm leading-5" role="status">
        <h2 className="flex items-center gap-2 font-bold text-navy">
          {sent && <CheckCircle2 className="size-4 text-success" aria-hidden />}
          {sent ? "Prüfe dein Postfach" : "Passwort für später festlegen"}
        </h2>
        <p className="mt-1 text-muted">
          {sent ? (
            <>
              Öffne den Link aus der E-Mail an{" "}
              <strong className="break-all">{email}</strong> in diesem Browser.
              Du kannst schon mit dem Kurs starten.
            </>
          ) : (
            <>
              Du bist angemeldet und kannst direkt starten. Den Link für dein
              Passwort senden wir auf Wunsch an{" "}
              <strong className="break-all">{email}</strong>.
            </>
          )}
        </p>
        {error && <p className="mt-2 text-danger">{error}</p>}
      </div>
      {!sent && (
        <Button
          variant="secondary"
          className="sm:shrink-0"
          onClick={() => void send(email)}
          disabled={sending}
        >
          {sending ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
          ) : (
            <Mail className="size-4" aria-hidden />
          )}
          {sending ? "Link wird gesendet" : "Link per E-Mail senden"}
        </Button>
      )}
    </aside>
  );
}
