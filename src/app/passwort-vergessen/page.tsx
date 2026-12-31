import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordResetForm } from "@/components/auth/password-reset-form";

export const metadata: Metadata = {
  title: "Passwort festlegen oder zurücksetzen",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const setup = reason === "setup" || reason === "setup_retry";
  return (
    <AuthShell
      eyebrow="Login & Sicherheit"
      title={
        setup ? "Passwort festlegen" : "Passwort festlegen oder zurücksetzen"
      }
      description={
        reason === "setup_retry"
          ? "Die erste Aktivierung konnte technisch nicht abgeschlossen werden. Fordere hier einen neuen, einmal verwendbaren Passwort-Link an."
          : setup
            ? "Gib die E-Mail-Adresse deiner Buchung ein. Wir schicken dir einen Link, mit dem du dein Passwort für den nächsten Login festlegst."
            : "Gib deine E-Mail-Adresse ein. Mit dem Link aus unserer E-Mail kannst du ein neues Passwort wählen."
      }
    >
      <PasswordResetForm />
    </AuthShell>
  );
}
