"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { usePasswordLink } from "@/components/auth/password-link";
import { Field } from "@/components/forms/field";
import { Button, buttonStyles } from "@/components/ui/button";

const schema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email("Bitte gib eine gültige E-Mail-Adresse ein.")),
});
type Values = z.infer<typeof schema>;

export function PasswordResetForm() {
  const { send, status, error } = usePasswordLink();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  if (status === "sent") {
    return (
      <div
        role="status"
        className="rounded-2xl border border-success/20 bg-success/5 p-6 text-center"
      >
        <CheckCircle2
          className="mx-auto size-8 text-success"
          aria-hidden="true"
        />
        <p className="mt-4 font-bold text-navy">Prüfe jetzt dein Postfach</p>
        <p className="mt-2 text-sm leading-6 text-muted">
          Wenn ein Konto zu dieser Adresse besteht, erhältst du eine E-Mail.
          Öffne den Link in diesem Browser und lege dein Passwort fest.
        </p>
        <Link
          href="/login"
          className={buttonStyles({
            variant: "secondary",
            className: "mt-6 w-full",
          })}
        >
          Zurück zum Login
        </Link>
      </div>
    );
  }

  return (
    <form
      className="space-y-5"
      onSubmit={handleSubmit(({ email }) => send(email))}
      noValidate
    >
      <Field
        label="E-Mail-Adresse"
        type="email"
        autoComplete="email"
        required
        error={errors.email?.message}
        {...register("email")}
      />
      {error && (
        <p
          className="rounded-xl bg-danger/5 p-4 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={isSubmitting}
      >
        {isSubmitting && (
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
        )}
        Link per E-Mail senden
      </Button>
      <Link
        href="/login"
        className={buttonStyles({ variant: "ghost", className: "w-full" })}
      >
        Zurück zum Login
      </Link>
    </form>
  );
}
