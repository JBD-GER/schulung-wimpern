"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type {
  StripeCheckoutElementsSdkOptions,
  StripeCheckoutSession,
  StripePaymentElementOptions,
} from "@stripe/stripe-js";
// Only PaymentStep requests Stripe.js. Importing the standard loader would
// already contact Stripe while the visitor is still choosing cookies.
import { loadStripe } from "@stripe/stripe-js/pure";
import {
  CheckoutElementsProvider,
  PaymentElement,
  useCheckoutElements,
} from "@stripe/react-stripe-js/checkout";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Pencil,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Checkbox, Field } from "@/components/forms/field";
import { Button, buttonStyles } from "@/components/ui/button";
import { COURSE_ACCESS_LABEL } from "@/data/access-policy";
import { EARLY_ACCESS_ACCEPTANCE_TEXT } from "@/data/checkout-legal";
import { COURSE } from "@/data/course";
import { trackEvent } from "@/lib/client/analytics";
import {
  cancelFunnelNavigation,
  checkoutOpened,
  funnelStep,
} from "@/lib/client/funnel";
import { trackGoogleAdsBeginCheckout } from "@/lib/client/google-ads";
import { formatPrice } from "@/lib/utils";
import { readConversionValue } from "./conversion-value";

type PublicProduct = {
  name: string;
  unitAmount: number | null;
  currency: string;
  taxBehavior: string | null;
  available: boolean;
};

type CheckoutTotals =
  | {
      status: "pending";
      subtotal: null;
      discount: null;
      tax: null;
      total: null;
      currency: string | null;
      taxBehavior: string | null;
      automaticTaxEnabled: boolean;
      automaticTaxStatus: string | null;
    }
  | {
      status: "ready";
      subtotal: number;
      discount: number;
      tax: number;
      total: number;
      conversionId: string | null;
      conversionValue: number | null;
      currency: string;
      taxBehavior: string | null;
      automaticTaxEnabled: boolean;
      automaticTaxStatus: string | null;
    };

function parseCheckoutTotals(value: unknown): CheckoutTotals | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const totals = value as Record<string, unknown>;
  const status = totals.status;
  const currency =
    typeof totals.currency === "string" && totals.currency.trim()
      ? totals.currency.toUpperCase()
      : null;
  const taxBehavior =
    typeof totals.taxBehavior === "string" ? totals.taxBehavior : null;
  const automaticTaxEnabled = totals.automaticTaxEnabled === true;
  const automaticTaxStatus =
    typeof totals.automaticTaxStatus === "string"
      ? totals.automaticTaxStatus
      : null;
  if (status === "pending") {
    return {
      status,
      subtotal: null,
      discount: null,
      tax: null,
      total: null,
      currency,
      taxBehavior,
      automaticTaxEnabled,
      automaticTaxStatus,
    };
  }
  const amounts = [totals.subtotal, totals.discount, totals.tax, totals.total];
  if (
    status !== "ready" ||
    currency === null ||
    amounts.some(
      (amount) =>
        typeof amount !== "number" ||
        !Number.isSafeInteger(amount) ||
        amount < 0,
    )
  ) {
    return null;
  }
  return {
    status,
    subtotal: totals.subtotal as number,
    discount: totals.discount as number,
    tax: totals.tax as number,
    total: totals.total as number,
    conversionId:
      typeof totals.conversionId === "string" &&
      /^start_[a-f0-9]{32}$/.test(totals.conversionId)
        ? totals.conversionId
        : null,
    conversionValue: readConversionValue(
      totals.conversionValueCents,
      totals.total as number,
      totals.tax as number,
    ),
    currency,
    taxBehavior,
    automaticTaxEnabled,
    automaticTaxStatus,
  };
}

const accountSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, "Bitte gib deinen Vornamen ein.")
    .max(80, "Bitte verwende höchstens 80 Zeichen."),
  lastName: z
    .string()
    .trim()
    .min(2, "Bitte gib deinen Nachnamen ein.")
    .max(80, "Bitte verwende höchstens 80 Zeichen."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(
      z
        .email("Bitte prüfe deine E-Mail-Adresse.")
        .max(254, "Diese E-Mail-Adresse ist zu lang."),
    ),
});

const loginSchema = z.object({
  email: accountSchema.shape.email,
  password: z.string().min(1, "Bitte gib dein Passwort ein."),
});

const billingSchema = z
  .object({
    billingType: z.enum(["private", "business"]),
    firstName: z.string().trim().min(2, "Bitte gib den Vornamen ein.").max(80),
    lastName: z.string().trim().min(2, "Bitte gib den Nachnamen ein.").max(80),
    companyName: z.string().trim().max(160).optional(),
    contactPerson: z.string().trim().max(140).optional(),
    legalForm: z.string().trim().max(100).optional(),
    companyCountry: z
      .string()
      .trim()
      .length(2, "Bitte wähle das Unternehmensland.")
      .optional(),
    street: z
      .string()
      .trim()
      .min(3, "Bitte gib Straße und Hausnummer ein.")
      .max(160),
    postalCode: z
      .string()
      .trim()
      .regex(/^\d{5}$/, "Bitte gib die fünfstellige Postleitzahl ein."),
    city: z.string().trim().min(2, "Bitte gib den Ort ein.").max(100),
    country: z
      .string()
      .trim()
      .length(2, "Bitte wähle ein Land.")
      .optional()
      .default("DE"),
    differentBillingAddress: z.boolean().optional().default(false),
    billingStreet: z.string().trim().max(160).optional(),
    billingPostalCode: z.string().trim().max(20).optional(),
    billingCity: z.string().trim().max(100).optional(),
    billingCountry: z
      .string()
      .trim()
      .length(2, "Bitte wähle das Rechnungsland.")
      .optional(),
    taxId: z.string().trim().max(32).optional(),
  })
  .superRefine((values, context) => {
    if (values.billingType === "business" && !values.companyName) {
      context.addIssue({
        code: "custom",
        path: ["companyName"],
        message: "Bitte gib den Firmennamen ein.",
      });
    }
    if (values.billingType === "business" && !values.companyCountry) {
      context.addIssue({
        code: "custom",
        path: ["companyCountry"],
        message: "Bitte wähle das Unternehmensland.",
      });
    }
    if (
      values.billingType === "business" &&
      `${values.companyName ?? ""} ${values.legalForm ?? ""}`.trim().length >
        255
    ) {
      context.addIssue({
        code: "custom",
        path: ["legalForm"],
        message:
          "Firmenname und Rechtsform dürfen zusammen höchstens 255 Zeichen lang sein.",
      });
    }
    if (values.billingType === "business" && values.differentBillingAddress) {
      if (!values.billingStreet || values.billingStreet.length < 3) {
        context.addIssue({
          code: "custom",
          path: ["billingStreet"],
          message: "Bitte gib Straße und Hausnummer der Rechnungsadresse ein.",
        });
      }
      if (!/^\d{5}$/.test(values.billingPostalCode ?? "")) {
        context.addIssue({
          code: "custom",
          path: ["billingPostalCode"],
          message: "Bitte gib die Postleitzahl der Rechnungsadresse ein.",
        });
      }
      if (!values.billingCity || values.billingCity.length < 2) {
        context.addIssue({
          code: "custom",
          path: ["billingCity"],
          message: "Bitte gib den Ort der Rechnungsadresse ein.",
        });
      }
      if (!values.billingCountry) {
        context.addIssue({
          code: "custom",
          path: ["billingCountry"],
          message: "Bitte wähle das Land der Rechnungsadresse.",
        });
      }
    }
  });

type AccountValues = z.infer<typeof accountSchema>;
type LoginValues = z.infer<typeof loginSchema>;
type BillingFormValues = z.input<typeof billingSchema>;
export type BillingValues = z.output<typeof billingSchema>;

type AuthenticatedCheckoutUser = {
  firstName: string;
  lastName: string;
  email: string;
  emailVerified: boolean;
};

type PaymentOperation =
  "preparing" | "discounting" | "confirming" | "cancelling";

const checkoutElementsAppearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#1D2733",
    colorText: "#20242A",
    colorDanger: "#A33A3A",
    borderRadius: "12px",
    fontFamily: "Manrope, sans-serif",
  },
} as const;

// Stripe Elements treats its configuration as instance state. Keeping both
// objects stable prevents a React state update on submit from updating the
// mounted iframe while `checkout.confirm()` is reading it.
const checkoutPaymentElementOptions = {
  layout: "accordion",
  fields: { billingDetails: "never" },
} satisfies StripePaymentElementOptions;

type CheckoutSessionStatus = {
  sessionStatus?: string;
  paymentStatus?: string;
};

function checkoutAmountsMatch(
  session: StripeCheckoutSession,
  totals: Extract<CheckoutTotals, { status: "ready" }>,
): boolean {
  const stripeTax =
    totals.taxBehavior === "exclusive"
      ? session.total.taxExclusive.minorUnitsAmount
      : session.total.taxInclusive.minorUnitsAmount;
  return (
    session.total.subtotal.minorUnitsAmount === totals.subtotal &&
    session.total.discount.minorUnitsAmount === totals.discount &&
    stripeTax === totals.tax &&
    session.total.total.minorUnitsAmount === totals.total &&
    session.currency.toUpperCase() === totals.currency.toUpperCase()
  );
}

type AppliedPromotion = {
  code: string;
  percentOff: number | null;
};

function readAppliedPromotion(
  session: StripeCheckoutSession,
): AppliedPromotion | null {
  const promotion = session.discountAmounts?.find((discount) =>
    discount.promotionCode?.trim(),
  );
  if (!promotion?.promotionCode) return null;

  return {
    code: promotion.promotionCode,
    percentOff: promotion.percentOff,
  };
}

function checkoutClientError(error: unknown): {
  name: string;
  message: string;
} {
  if (error instanceof Error) {
    return {
      name: error.name.slice(0, 80),
      message: error.message.trim().slice(0, 500),
    };
  }
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return {
      name: "CheckoutError",
      message: error.message.trim().slice(0, 500),
    };
  }
  return { name: "CheckoutError", message: "Unbekannter Browserfehler" };
}

function reportCheckoutClientError(input: {
  sessionId: string;
  stage: "address_sync" | "validation" | "confirmation";
  error: unknown;
}) {
  const detail = checkoutClientError(input.error);
  void fetch("/api/checkout/intent/client-error", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sessionId: input.sessionId,
      stage: input.stage,
      errorName: detail.name,
      message: detail.message,
    }),
    keepalive: true,
  }).catch(() => undefined);
}

function getBillingAddress(billing: BillingValues) {
  const usesDifferentAddress =
    billing.billingType === "business" && billing.differentBillingAddress;
  return {
    street: usesDifferentAddress ? billing.billingStreet! : billing.street,
    postalCode: usesDifferentAddress
      ? billing.billingPostalCode!
      : billing.postalCode,
    city: usesDifferentAddress ? billing.billingCity! : billing.city,
    country: usesDifferentAddress
      ? billing.billingCountry!
      : billing.billingType === "business"
        ? billing.companyCountry!
        : billing.country,
  };
}

function getInvoiceName(billing: BillingValues) {
  if (billing.billingType !== "business" || !billing.companyName) {
    return `${billing.firstName} ${billing.lastName}`;
  }
  const legalForm = billing.legalForm?.trim();
  return legalForm
    ? `${billing.companyName.trim()} ${legalForm}`
    : billing.companyName.trim();
}

function StepIndicator({
  step,
  onNavigate,
  navigating,
}: {
  step: number;
  onNavigate: (step: number) => void;
  navigating: boolean;
}) {
  const steps = [
    { label: "Teilnehmerdaten", short: "Kontakt" },
    { label: "Rechnungsdaten", short: "Adresse" },
    { label: "Sicher bezahlen", short: "Zahlung" },
  ];
  return (
    <ol className="flex items-center" aria-label="Bestellschritte">
      {steps.map(({ label, short }, index) => {
        const position = index + 1;
        const done = step > position;
        return (
          <li
            key={label}
            className={index === 0 ? "" : "flex flex-1 items-center"}
          >
            {index > 0 && (
              <span
                className={`mx-1.5 h-px flex-1 sm:mx-4 ${step >= position ? "bg-gold" : "bg-line"}`}
                aria-hidden="true"
              />
            )}
            <button
              type="button"
              className={`flex min-h-11 items-center gap-1.5 text-xs font-bold sm:gap-2.5 sm:text-sm ${step >= position ? "text-navy" : "text-muted"} ${done ? "cursor-pointer underline decoration-gold underline-offset-4" : ""}`}
              disabled={!done || navigating}
              aria-current={position === step ? "step" : undefined}
              aria-label={
                done
                  ? `Zurück zu ${label}`
                  : `${short}, Schritt ${position} von 3`
              }
              onClick={() => onNavigate(position)}
            >
              <span
                className={`grid size-6 shrink-0 place-items-center rounded-full text-xs sm:size-8 sm:text-sm ${done ? "bg-success/10 text-success" : position === step ? "bg-navy text-white" : "border border-line bg-ivory"}`}
              >
                {done ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  position
                )}
              </span>
              {short}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

async function submitContact({ firstName, lastName, email }: AccountValues) {
  const response = await fetch("/api/checkout/intent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ firstName, lastName, email }),
  }).catch(() => {
    throw new Error(
      "Prüfe deine Internetverbindung und versuche es noch einmal. Deine Angaben bleiben hier erhalten.",
    );
  });
  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    ready?: boolean;
    error?: string;
    message?: string;
  };
  if (!response.ok) {
    const error = new Error(
      data.message ??
        "Wir konnten die Buchung gerade nicht starten. Bitte versuche es erneut.",
    );
    Object.assign(error, { code: data.error });
    throw error;
  }
  if (data.ok !== true || data.ready === false)
    throw new Error("Bitte prüfe deine Angaben und versuche es erneut.");
  return true;
}

function AccountStep({
  initialIdentity,
  onSignedOut,
  onComplete,
  resumePayment,
  onResumePayment,
}: {
  initialIdentity: AccountValues | null;
  onSignedOut: () => void;
  onComplete: (
    identity: { firstName: string; lastName: string; email: string },
    submitted: boolean,
  ) => void;
  resumePayment: boolean;
  onResumePayment: (
    identity: { firstName: string; lastName: string; email: string },
    billing: BillingValues,
  ) => void;
}) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [message, setMessage] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const freshEntry = useRef(false);
  const [authenticatedUser, setAuthenticatedUser] =
    useState<AuthenticatedCheckoutUser | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [creatingIntent, setCreatingIntent] = useState(false);
  const createIntentInFlightRef = useRef(false);
  const accountForm = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: initialIdentity ?? {
      firstName: "",
      lastName: "",
      email: "",
    },
  });
  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function createIntent(values: AccountValues) {
    if (createIntentInFlightRef.current) {
      throw new Error("Der Checkout wird bereits vorbereitet.");
    }
    createIntentInFlightRef.current = true;
    setCreatingIntent(true);
    try {
      return await submitContact(values);
    } finally {
      createIntentInFlightRef.current = false;
      setCreatingIntent(false);
    }
  }

  async function readAuthenticatedUser() {
    const response = await fetch("/api/auth/session", {
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await response.json().catch(() => ({}))) as {
      authenticated?: boolean;
      emailVerified?: boolean;
      user?: { email?: string; firstName?: string; lastName?: string };
    };
    if (!response.ok || typeof data?.authenticated !== "boolean") return;
    if (!data.authenticated || !data.user?.email) return null;
    return {
      firstName: data.user.firstName ?? "",
      lastName: data.user.lastName ?? "",
      email: data.user.email,
      emailVerified: Boolean(data.emailVerified),
    } satisfies AuthenticatedCheckoutUser;
  }

  useEffect(() => {
    // Only the rendered, usable first step can consume a booking click.
    if (!checkingSession && freshEntry.current) checkoutOpened();
  }, [checkingSession]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const statusRequest = fetch("/api/checkout/intent/status", {
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      // A new visitor needs both checks. Avoid a second round-trip delay.
      const userRequest = resumePayment
        ? null
        : readAuthenticatedUser().catch(() => undefined);
      const intentResponse = await statusRequest;
      const intentData = (await intentResponse.json().catch(() => ({}))) as {
        ready?: boolean;
        phase?: string;
        redirectUrl?: string | null;
        identity?: { email?: string; firstName?: string; lastName?: string };
        billing?: unknown;
      };
      if (
        intentResponse.ok &&
        intentData.redirectUrl?.startsWith(
          "/zahlung-erfolgreich?session_id=cs_",
        )
      ) {
        if (active) window.location.assign(intentData.redirectUrl);
        return;
      }
      const resumedBilling = billingSchema.safeParse(intentData.billing);
      if (
        intentResponse.ok &&
        resumePayment &&
        intentData.phase === "payment" &&
        intentData.identity?.email &&
        intentData.identity.firstName &&
        intentData.identity.lastName &&
        resumedBilling.success
      ) {
        if (active) {
          onResumePayment(
            {
              firstName: intentData.identity.firstName,
              lastName: intentData.identity.lastName,
              email: intentData.identity.email,
            },
            resumedBilling.data,
          );
        }
        return;
      }
      if (
        intentResponse.ok &&
        intentData.ready &&
        intentData.identity?.email &&
        intentData.identity.firstName &&
        intentData.identity.lastName
      ) {
        if (active) {
          // Restoring an existing intent is not another submission.
          onComplete(
            {
              firstName: intentData.identity.firstName,
              lastName: intentData.identity.lastName,
              email: intentData.identity.email,
            },
            false,
          );
        }
        return;
      }

      const currentUser = await (userRequest ?? readAuthenticatedUser());
      if (active) {
        // A missing/expired intent is normal for a new visitor. A failed
        // status check must not turn a possible recovery into a new click.
        freshEntry.current =
          !resumePayment &&
          currentUser !== undefined &&
          (intentResponse.status === 401 ||
            intentResponse.status === 410 ||
            (intentResponse.ok && intentData.ready === false));
        setAuthenticatedUser(currentUser ?? null);
      }
    })()
      .catch(() => undefined)
      .finally(() => {
        if (!active) return;
        if (!freshEntry.current) cancelFunnelNavigation();
        setCheckingSession(false);
      });
    return () => {
      active = false;
    };
    // Die Prüfung soll nur beim Öffnen dieses Checkout-Schritts laufen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signup(values: AccountValues) {
    setMessage(null);
    try {
      const accepted = await createIntent(values);
      onComplete(values, accepted);
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "checkout_login_required"
      ) {
        loginForm.setValue("email", values.email);
        setMode("login");
      }
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "checkout_email_mismatch"
      ) {
        const currentUser = await readAuthenticatedUser().catch(() => null);
        if (currentUser) setAuthenticatedUser(currentUser);
      }
      setMessage(
        error instanceof Error
          ? error.message
          : "Die Checkout-Sitzung konnte nicht angelegt werden.",
      );
    }
  }

  async function continueWithAuthenticatedUser() {
    if (!authenticatedUser) return;
    setMessage(null);
    try {
      const accepted = await createIntent({
        firstName: authenticatedUser.firstName,
        lastName: authenticatedUser.lastName,
        email: authenticatedUser.email,
      });
      onComplete(authenticatedUser, accepted);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Die Checkout-Sitzung konnte nicht vorbereitet werden.",
      );
    }
  }

  async function logoutForNewBooking() {
    setLoggingOut(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!response.ok) {
        setMessage(
          data.message ??
            "Die Abmeldung war nicht möglich. Bitte versuche es erneut.",
        );
        return;
      }
      setAuthenticatedUser(null);
      setMode("signup");
      onSignedOut();
      accountForm.reset({ firstName: "", lastName: "", email: "" });
      loginForm.reset();
    } catch {
      setMessage(
        "Die Abmeldung war wegen einer Netzwerkstörung nicht möglich. Bitte versuche es erneut.",
      );
    } finally {
      setLoggingOut(false);
    }
  }

  async function login(values: LoginValues) {
    setMessage(null);
    try {
      await signInAndContinue(values);
    } catch {
      setMessage("Die Anmeldung wurde unterbrochen. Bitte versuche es erneut.");
    }
  }

  async function signInAndContinue(values: LoginValues) {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    if (!response.ok) {
      setMessage(
        data.message ??
          "Die Anmeldung war nicht möglich. Prüfe deine Eingaben.",
      );
      return;
    }
    const sessionResponse = await fetch("/api/auth/session", {
      cache: "no-store",
    });
    const sessionData = (await sessionResponse.json().catch(() => ({}))) as {
      authenticated?: boolean;
      emailVerified?: boolean;
      user?: { firstName?: string; lastName?: string; email?: string };
    };
    const identity = {
      firstName: sessionData.user?.firstName ?? "",
      lastName: sessionData.user?.lastName ?? "",
      email: sessionData.user?.email ?? values.email,
    };
    if (
      !sessionResponse.ok ||
      !sessionData.authenticated ||
      !sessionData.emailVerified
    ) {
      setMessage(
        "Deine bestätigte Anmeldung konnte nicht geladen werden. Bitte versuche es erneut.",
      );
      return;
    }
    if (!identity.firstName || !identity.lastName) {
      setMessage(
        "Bitte ergänze zuerst Vor- und Nachnamen in deinem Profil oder nutze die neue Buchung.",
      );
      return;
    }
    try {
      const accepted = await createIntent(identity);
      onComplete(identity, accepted);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Die Checkout-Sitzung konnte nicht vorbereitet werden.",
      );
    }
  }

  if (checkingSession) {
    return (
      <div className="grid min-h-48 place-items-center" role="status">
        <div className="text-center">
          <LoaderCircle
            className="mx-auto size-7 animate-spin text-gold"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-semibold text-muted">
            Sichere Sitzung wird geprüft …
          </p>
        </div>
      </div>
    );
  }

  if (authenticatedUser) {
    const canContinue =
      authenticatedUser.emailVerified &&
      Boolean(authenticatedUser.firstName) &&
      Boolean(authenticatedUser.lastName);
    const displayName =
      [authenticatedUser.firstName, authenticatedUser.lastName]
        .filter(Boolean)
        .join(" ") || "Angemeldetes Konto";

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-success/25 bg-success/5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success/10 text-success">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy">
                Du bist bereits angemeldet
              </p>
              <p className="mt-1 font-semibold text-navy">{displayName}</p>
              <p className="break-all text-sm text-muted">
                {authenticatedUser.email}
              </p>
            </div>
          </div>
        </div>

        {!canContinue && (
          <p
            className="rounded-xl border border-gold/30 bg-gold/5 p-4 text-sm leading-6 text-navy"
            role="status"
          >
            Dieses ältere Konto ist noch nicht vollständig eingerichtet. Melde
            dich bitte ab und starte die Buchung mit deinen vollständigen Daten
            neu.
          </p>
        )}
        {message && (
          <p
            className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm leading-6 text-danger"
            role="alert"
          >
            {message}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {canContinue && (
            <Button
              type="button"
              size="lg"
              disabled={creatingIntent || loggingOut}
              onClick={() => void continueWithAuthenticatedUser()}
            >
              Mit diesem Konto fortfahren
              <ArrowRight className="size-5" aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="lg"
            className={canContinue ? undefined : "sm:col-span-2"}
            disabled={loggingOut || creatingIntent}
            onClick={() => void logoutForNewBooking()}
          >
            {loggingOut && (
              <LoaderCircle
                className="size-5 animate-spin"
                aria-hidden="true"
              />
            )}
            Abmelden und neu buchen
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {mode === "signup" ? (
        <form
          key="signup"
          onSubmit={(event) => void accountForm.handleSubmit(signup)(event)}
          className="space-y-4 sm:space-y-5"
          noValidate
        >
          <p className="text-sm leading-5 text-muted">
            Gib deinen Namen so ein, wie er auf dem Zertifikat stehen soll.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <Field
              label="Vorname"
              enterKeyHint="next"
              autoComplete="given-name"
              required
              error={accountForm.formState.errors.firstName?.message}
              {...accountForm.register("firstName")}
            />
            <Field
              label="Nachname"
              enterKeyHint="next"
              autoComplete="family-name"
              required
              error={accountForm.formState.errors.lastName?.message}
              {...accountForm.register("lastName")}
            />
          </div>
          <Field
            label="E-Mail-Adresse"
            type="email"
            autoComplete="email"
            required
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            hint="Hierhin senden wir deine Bestätigung. Dein Passwort kannst du nach der Zahlung festlegen."
            error={accountForm.formState.errors.email?.message}
            {...accountForm.register("email")}
          />
          {message && (
            <p
              className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm leading-6 text-danger"
              role="alert"
            >
              {message}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={accountForm.formState.isSubmitting}
            aria-busy={accountForm.formState.isSubmitting}
          >
            {accountForm.formState.isSubmitting ? (
              <LoaderCircle
                className="size-5 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <>
                Weiter zur Adresse
                <ArrowRight className="size-5" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>
      ) : (
        <form
          key="login"
          onSubmit={(event) => void loginForm.handleSubmit(login)(event)}
          className="space-y-5"
          noValidate
        >
          <Field
            label="E-Mail-Adresse"
            type="email"
            autoComplete="email"
            required
            error={loginForm.formState.errors.email?.message}
            {...loginForm.register("email")}
          />
          <Field
            label="Passwort"
            type="password"
            autoComplete="current-password"
            required
            error={loginForm.formState.errors.password?.message}
            {...loginForm.register("password")}
          />
          <div className="text-right">
            <Link
              href="/passwort-vergessen"
              className="text-sm font-bold text-navy underline decoration-gold underline-offset-4"
            >
              Passwort vergessen oder noch keins?
            </Link>
          </div>
          {message && (
            <p
              className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm leading-6 text-danger"
              role="alert"
            >
              {message}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={loginForm.formState.isSubmitting}
          >
            {loginForm.formState.isSubmitting && (
              <LoaderCircle
                className="size-5 animate-spin"
                aria-hidden="true"
              />
            )}
            Sicher anmelden
          </Button>
        </form>
      )}
      <div className="mt-4 text-center text-sm text-muted">
        {mode === "signup" ? "Schon ein Konto? " : "Doch kein Konto? "}
        <button
          type="button"
          className="min-h-11 cursor-pointer font-bold text-navy underline decoration-gold underline-offset-4"
          disabled={
            creatingIntent ||
            accountForm.formState.isSubmitting ||
            loginForm.formState.isSubmitting
          }
          onClick={() => {
            if (mode === "signup") {
              loginForm.reset({
                email: accountForm.getValues("email"),
                password: "",
              });
              setMode("login");
            } else {
              accountForm.setValue("email", loginForm.getValues("email"));
              loginForm.reset();
              setMode("signup");
            }
            setMessage(null);
          }}
        >
          {mode === "signup" ? "Anmelden" : "Neu buchen"}
        </button>
      </div>
    </div>
  );
}

function BillingStep({
  identity,
  readDraft,
  initialValues,
  onBack,
  onComplete,
}: {
  identity: { firstName: string; lastName: string; email: string };
  readDraft: Ref<() => BillingFormValues>;
  initialValues: BillingFormValues | null;
  onBack: () => void;
  onComplete: (values: BillingValues) => void;
}) {
  const form = useForm<BillingFormValues, unknown, BillingValues>({
    resolver: zodResolver(billingSchema),
    shouldUnregister: true,
    defaultValues: initialValues ?? {
      billingType: "private",
      firstName: identity.firstName,
      lastName: identity.lastName,
      companyName: "",
      contactPerson: "",
      legalForm: "",
      companyCountry: "DE",
      street: "",
      postalCode: "",
      city: "",
      country: "DE",
      differentBillingAddress: false,
      billingStreet: "",
      billingPostalCode: "",
      billingCity: "",
      billingCountry: "DE",
      taxId: "",
    },
  });
  const { getValues } = form;
  useImperativeHandle(readDraft, () => () => getValues(), [getValues]);
  const [editName, setEditName] = useState(false);
  const [firstName, lastName] = useWatch({
    control: form.control,
    name: ["firstName", "lastName"],
  });
  const billingType = useWatch({ control: form.control, name: "billingType" });
  const differentBillingAddress = useWatch({
    control: form.control,
    name: "differentBillingAddress",
  });
  function complete(values: BillingValues) {
    onComplete({
      ...values,
      country:
        values.billingType === "business"
          ? values.companyCountry!
          : values.country,
    });
  }
  return (
    <form
      onSubmit={form.handleSubmit(complete, (errors) => {
        if (errors.firstName || errors.lastName) setEditName(true);
      })}
      className="space-y-4 sm:space-y-5"
      noValidate
    >
      <fieldset>
        <legend className="sr-only">Rechnung für</legend>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {(["private", "business"] as const).map((type) => (
            <label
              key={type}
              className={`flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-xl border p-2 text-xs font-bold sm:gap-3 sm:p-3 sm:text-sm ${billingType === type ? "border-navy bg-navy/5 text-navy" : "border-line bg-white text-muted"}`}
            >
              <input
                type="radio"
                value={type}
                className="accent-navy"
                {...form.register("billingType")}
              />
              {type === "private" ? (
                <UserRound
                  className="hidden size-5 sm:block"
                  aria-hidden="true"
                />
              ) : (
                <Building2
                  className="hidden size-5 sm:block"
                  aria-hidden="true"
                />
              )}
              {type === "private" ? "Privat" : "Unternehmen"}
            </label>
          ))}
        </div>
      </fieldset>
      {billingType === "business" && (
        <div className="space-y-5 rounded-2xl border border-line bg-ivory/60 p-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Firmenname (ohne Rechtsform)"
              autoComplete="organization"
              required
              error={form.formState.errors.companyName?.message}
              {...form.register("companyName")}
            />
            <Field
              label="Rechtsform (optional)"
              autoComplete="off"
              error={form.formState.errors.legalForm?.message}
              hint="Zum Beispiel Einzelunternehmen, GmbH oder GbR."
              {...form.register("legalForm")}
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Ansprechpartner (optional)"
              autoComplete="name"
              error={form.formState.errors.contactPerson?.message}
              {...form.register("contactPerson")}
            />
            <input
              type="hidden"
              value="DE"
              {...form.register("companyCountry")}
            />
          </div>
        </div>
      )}
      {!editName && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-ivory px-4 py-2 text-sm text-navy">
          <div className="min-w-0">
            <p className="font-bold wrap-anywhere">
              {firstName} {lastName}
            </p>
            <p className="text-xs text-muted wrap-anywhere">{identity.email}</p>
          </div>
          <button
            type="button"
            className="flex min-h-11 shrink-0 items-center gap-1.5 font-bold underline decoration-gold underline-offset-4"
            onClick={() => setEditName(true)}
            aria-label="Rechnungsnamen ändern"
          >
            <Pencil aria-hidden="true" className="size-3.5" />
            Name ändern
          </button>
        </div>
      )}
      <div className={editName ? "grid grid-cols-2 gap-3 sm:gap-4" : "hidden"}>
        <Field
          label="Vorname"
          autoComplete="given-name"
          required
          error={form.formState.errors.firstName?.message}
          {...form.register("firstName")}
        />
        <Field
          label="Nachname"
          autoComplete="family-name"
          required
          error={form.formState.errors.lastName?.message}
          {...form.register("lastName")}
        />
      </div>
      <div>
        <p className="mb-3 text-sm font-bold text-navy">
          {billingType === "business"
            ? "Unternehmensanschrift"
            : "Rechnungsanschrift"}{" "}
          <span className="font-normal text-muted">· Deutschland</span>
        </p>
        <div className="space-y-5">
          <Field
            label="Straße und Hausnummer"
            autoComplete="street-address"
            required
            error={form.formState.errors.street?.message}
            {...form.register("street")}
          />
          <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.3fr)] gap-3 sm:gap-4">
            <Field
              label="Postleitzahl"
              inputMode="numeric"
              maxLength={5}
              autoComplete="postal-code"
              required
              error={form.formState.errors.postalCode?.message}
              {...form.register("postalCode")}
            />
            <Field
              label="Ort"
              autoComplete="address-level2"
              required
              error={form.formState.errors.city?.message}
              {...form.register("city")}
            />
          </div>
          <input type="hidden" value="DE" {...form.register("country")} />
        </div>
      </div>
      {billingType === "business" && (
        <>
          <Checkbox
            id="different-billing-address"
            {...form.register("differentBillingAddress")}
            label="Die Rechnungsadresse weicht von der Unternehmensanschrift ab."
          />
          {differentBillingAddress && (
            <fieldset className="space-y-5 rounded-2xl border border-line bg-white p-5">
              <legend className="px-2 text-sm font-bold text-navy">
                Abweichende Rechnungsadresse
              </legend>
              <Field
                label="Straße und Hausnummer"
                autoComplete="billing street-address"
                required
                error={form.formState.errors.billingStreet?.message}
                {...form.register("billingStreet")}
              />
              <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.3fr)] gap-3 sm:gap-4">
                <Field
                  label="Postleitzahl"
                  inputMode="numeric"
                  maxLength={5}
                  autoComplete="billing postal-code"
                  required
                  error={form.formState.errors.billingPostalCode?.message}
                  {...form.register("billingPostalCode")}
                />
                <Field
                  label="Ort"
                  autoComplete="billing address-level2"
                  required
                  error={form.formState.errors.billingCity?.message}
                  {...form.register("billingCity")}
                />
              </div>
              <input
                type="hidden"
                value="DE"
                {...form.register("billingCountry")}
              />
              <p className="text-sm text-muted">Rechnungsland · Deutschland</p>
            </fieldset>
          )}
          <Field
            label="Umsatzsteuer-ID (optional)"
            autoComplete="off"
            error={form.formState.errors.taxId?.message}
            hint="Nur angeben, wenn für dein Unternehmen vorhanden und für die Rechnung relevant."
            {...form.register("taxId")}
          />
        </>
      )}
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-between">
        <Button variant="ghost" size="lg" onClick={onBack}>
          <ArrowLeft className="size-5" aria-hidden="true" />
          Zurück
        </Button>
        <Button type="submit" size="lg">
          Zur sicheren Zahlung{" "}
          <ArrowRight className="size-5" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}

function PaymentCourse({ product }: { product: PublicProduct }) {
  return (
    <div className="space-y-1">
      <p className="text-sm leading-5 font-bold text-navy [overflow-wrap:anywhere]">
        {product.name || COURSE.productName}
      </p>
      <p className="text-sm leading-5 text-muted">
        7 Lernvideos, 28 Praxisaufgaben und 7 Tests. Nach Bestehen erhältst du
        dein Zertifikat.
      </p>
      <p className="flex items-center gap-1.5 text-sm font-semibold text-success">
        <Check className="size-4 shrink-0" aria-hidden="true" />
        {COURSE_ACCESS_LABEL}
      </p>
    </div>
  );
}

function CancelPaymentButton({
  onCancel,
  cancelling,
  disabled,
}: {
  onCancel: () => void;
  cancelling: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="mx-auto block min-h-11 px-3 text-sm font-bold text-muted underline underline-offset-4 hover:text-navy disabled:cursor-not-allowed disabled:opacity-50"
      onClick={onCancel}
      disabled={disabled || cancelling}
    >
      {cancelling ? "Buchung wird beendet …" : "Buchung abbrechen"}
    </button>
  );
}

function PaymentPanel({
  sessionId,
  billing,
  product,
  totals,
  onError,
  onApplyPromotion,
  onCancel,
  onOperationStart,
  onOperationEnd,
  onPaymentReady,
  cancelling,
}: {
  sessionId: string;
  billing: BillingValues;
  product: PublicProduct;
  totals: Extract<CheckoutTotals, { status: "ready" }>;
  onError: (message: string) => void;
  onApplyPromotion: (promotionCode: string) => Promise<boolean>;
  onCancel: () => void;
  onOperationStart: (operation: PaymentOperation) => boolean;
  onOperationEnd: (operation: PaymentOperation) => void;
  onPaymentReady: () => void;
  cancelling: boolean;
}) {
  const result = useCheckoutElements();
  const router = useRouter();
  const [processing, setProcessing] = useState(false);
  const [promotionCode, setPromotionCode] = useState("");
  const [applyingPromotion, setApplyingPromotion] = useState(false);
  const [failedPaymentSessionId, setFailedPaymentSessionId] = useState<
    string | null
  >(null);
  const confirmInFlightRef = useRef(false);
  const activePanel = useRef<HTMLDivElement>(null);

  const providerLoadFailed = result.type === "error";

  useEffect(() => {
    if (!providerLoadFailed) return;
    trackEvent("checkout_payment_methods_load_error");
  }, [providerLoadFailed]);

  if (result.type === "loading")
    return (
      <div
        className="flex min-h-32 items-center justify-center gap-3 text-sm font-semibold text-navy"
        role="status"
      >
        <LoaderCircle
          className="size-5 animate-spin text-gold"
          aria-hidden="true"
        />
        Zahlungsarten werden geladen …
      </div>
    );
  if (providerLoadFailed || failedPaymentSessionId === sessionId)
    return (
      <div className="space-y-4 rounded-xl border border-gold/30 bg-gold/5 p-5">
        <div className="flex gap-3" role="alert">
          <AlertCircle
            className="mt-0.5 size-5 shrink-0 text-gold"
            aria-hidden="true"
          />
          <div>
            <p className="font-bold text-navy">
              Die Zahlungsmethoden wurden kurz unterbrochen
            </p>
            <p className="mt-1 text-sm leading-6 text-muted">
              Lade das Zahlungsformular neu. Deine Angaben bleiben erhalten.
            </p>
          </div>
        </div>
        <a
          className={buttonStyles({ size: "lg", className: "w-full" })}
          href="/checkout?payment=recovering&resume=payment"
        >
          Zahlungsmethoden neu laden
        </a>
        <CancelPaymentButton onCancel={onCancel} cancelling={cancelling} />
      </div>
    );
  const { checkout } = result;
  const appliedPromotion = readAppliedPromotion(checkout);
  const payableTotal = totals.total > 0;

  async function applyPromotion() {
    const normalizedCode = promotionCode.trim();
    if (!normalizedCode || applyingPromotion || processing || cancelling)
      return;
    setApplyingPromotion(true);
    onError("");
    try {
      await onApplyPromotion(normalizedCode);
    } finally {
      setApplyingPromotion(false);
    }
  }

  async function confirm() {
    if (
      confirmInFlightRef.current ||
      !payableTotal ||
      !onOperationStart("confirming")
    ) {
      return;
    }
    confirmInFlightRef.current = true;
    const address = getBillingAddress(billing);
    setProcessing(true);
    onError("");
    let stage: "address_sync" | "validation" | "confirmation" = "address_sync";
    let confirmationSucceeded = false;
    try {
      // The invoice address was collected in the preceding checkout step.
      // Stripe's Custom Checkout contract requires that a distinct address
      // step updates the Session before its Elements are validated.
      const addressUpdate = await checkout.updateBillingAddress({
        name: getInvoiceName(billing),
        address: {
          line1: address.street,
          postal_code: address.postalCode,
          city: address.city,
          country: address.country,
        },
      });
      if (addressUpdate.type === "error") {
        trackEvent("checkout_payment_error");
        onError(
          addressUpdate.error.message ||
            "Die Rechnungsadresse konnte nicht an Stripe übermittelt werden.",
        );
        return;
      }
      if (!checkoutAmountsMatch(addressUpdate.session, totals)) {
        trackEvent("checkout_payment_error");
        onError(
          "Der Gesamtbetrag hat sich nach der Adressprüfung geändert. Bitte brich die Buchung ab und starte sie neu.",
        );
        return;
      }

      stage = "validation";
      const validation = await checkout.validateElements();
      if (validation.type === "error") {
        trackEvent("checkout_payment_error");
        onError(
          validation.error.validation_errors[0]?.message ||
            validation.error.message ||
            "Bitte prüfe deine Zahlungsdaten.",
        );
        return;
      }
      if (
        !validation.session.canConfirm ||
        !checkoutAmountsMatch(validation.session, totals)
      ) {
        trackEvent("checkout_payment_error");
        onError(
          validation.session.canConfirm
            ? "Der Gesamtbetrag hat sich geändert. Bitte brich die Buchung ab und starte sie neu."
            : "Bitte prüfe deine Zahlungsdaten und ergänze fehlende Angaben.",
        );
        return;
      }

      stage = "confirmation";
      trackEvent("checkout_payment_submitted");
      // Loading Elements or applying a promo code can replace a Stripe session.
      // Only a validated submission starts payment. Never wait for Ads here.
      if (totals.conversionId && totals.conversionValue !== null) {
        void trackGoogleAdsBeginCheckout({
          conversionId: totals.conversionId,
          value: totals.conversionValue,
          currency: totals.currency,
        }).catch(() => undefined);
      }
      const confirmed = await checkout.confirm({
        redirect: "if_required",
      });
      if (confirmed.type === "error") {
        trackEvent("checkout_payment_error");
        onError(
          confirmed.error.message ||
            "Die Zahlung konnte nicht abgeschlossen werden.",
        );
        return;
      }
      confirmationSucceeded = true;
    } catch (error) {
      trackEvent("checkout_payment_error");
      reportCheckoutClientError({ sessionId, stage, error });

      let authoritativeStatus: CheckoutSessionStatus | null = null;
      try {
        const statusResponse = await fetch(
          `/api/checkout/intent/session?session_id=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        const statusData = (await statusResponse
          .json()
          .catch(() => ({}))) as CheckoutSessionStatus;
        if (statusResponse.ok) authoritativeStatus = statusData;
      } catch {
        // The message below deliberately remains cautious when neither the
        // browser nor our server can currently reach Stripe.
      }

      if (
        authoritativeStatus?.paymentStatus === "paid" ||
        authoritativeStatus?.sessionStatus === "complete"
      ) {
        confirmationSucceeded = true;
      } else if (
        authoritativeStatus?.sessionStatus === "open" &&
        authoritativeStatus.paymentStatus === "unpaid"
      ) {
        onError(
          "Stripe hat keine Belastung bestätigt. Prüfe deine Zahlungsdaten und versuche es erneut.",
        );
        return;
      } else if (authoritativeStatus?.sessionStatus === "expired") {
        onError(
          "Die Sitzung ist abgelaufen. Stripe hat keine Belastung bestätigt. Bitte brich die Buchung ab und starte sie neu.",
        );
        return;
      } else {
        onError(
          "Wir konnten den Zahlungsstatus nicht prüfen. Bitte starte keine zweite Buchung. Prüfe deine Verbindung und versuche dieselbe Zahlung gleich noch einmal.",
        );
        return;
      }
    } finally {
      confirmInFlightRef.current = false;
      setProcessing(false);
      onOperationEnd("confirming");
    }

    if (confirmationSucceeded) {
      router.replace(
        `/zahlung-erfolgreich?session_id=${encodeURIComponent(sessionId)}`,
      );
    }
  }

  return (
    <div ref={activePanel} className="min-w-0 space-y-5">
      {totals.discount > 0 ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-xl bg-success/5 p-3 text-sm font-bold text-success [overflow-wrap:anywhere]"
        >
          <Check className="size-5 shrink-0" aria-hidden="true" />
          <span>
            {appliedPromotion
              ? `Code „${appliedPromotion.code}“ ist aktiv`
              : "Rabattcode ist aktiv"}
            {appliedPromotion?.percentOff != null
              ? ` · ${appliedPromotion.percentOff} % Rabatt`
              : ""}
          </span>
        </p>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void applyPromotion();
          }}
        >
          <label
            htmlFor="promotion-code-payment"
            className="block text-sm font-bold text-navy"
          >
            Rabattcode{" "}
            <span aria-hidden="true" className="font-normal text-muted">
              (optional)
            </span>
          </label>
          <div className="flex gap-2">
            <input
              id="promotion-code-payment"
              value={promotionCode}
              onChange={(event) => {
                setPromotionCode(
                  event.target.value.replace(/[^A-Za-z0-9-]/g, ""),
                );
                onError("");
              }}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={100}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-base text-ink shadow-sm transition placeholder:text-muted/65 hover:border-navy/35 focus:border-gold focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              disabled={applyingPromotion || processing || cancelling}
            />
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              className="min-h-11 shrink-0 px-3 sm:px-5"
              disabled={
                !promotionCode.trim() ||
                applyingPromotion ||
                processing ||
                cancelling
              }
            >
              {applyingPromotion ? "Wird geprüft …" : "Code anwenden"}
            </Button>
          </div>
        </form>
      )}
      <section aria-labelledby="payment-method-heading" className="space-y-3">
        <h3 id="payment-method-heading" className="font-bold text-navy">
          Zahlungsart wählen
        </h3>
        <PaymentElement
          options={checkoutPaymentElementOptions}
          onReady={() => {
            setFailedPaymentSessionId(null);
            if (activePanel.current?.isConnected) onPaymentReady();
          }}
          onLoadError={() => {
            trackEvent("checkout_payment_methods_load_error");
            setFailedPaymentSessionId(sessionId);
          }}
        />
        <p className="flex items-start gap-2 text-xs leading-5 text-muted">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-success"
            aria-hidden="true"
          />
          Stripe verarbeitet deine Zahlungsdaten verschlüsselt. Wir speichern
          sie nicht auf unserem Server.
        </p>
      </section>
      <section
        className="rounded-xl border border-line bg-ivory/60 p-4"
        aria-labelledby="binding-order-total"
        aria-live="polite"
      >
        <h3 id="binding-order-total" className="mb-2 font-bold text-navy">
          Deine Bestellung
        </h3>
        <PaymentCourse product={product} />
        <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm tabular-nums [&_dd]:shrink-0 [&_dd]:text-right">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">
              {totals.taxBehavior === "exclusive"
                ? "Preis vor Steuer"
                : "Produktpreis"}
            </dt>
            <dd className="font-semibold text-navy">
              {formatPrice(totals.subtotal, totals.currency)}
            </dd>
          </div>
          {totals.discount > 0 && (
            <div className="flex justify-between gap-4 text-success">
              <dt className="min-w-0 [overflow-wrap:anywhere]">
                Rabatt
                {appliedPromotion ? ` (${appliedPromotion.code})` : ""}
              </dt>
              <dd className="font-semibold">
                {formatPrice(-totals.discount, totals.currency)}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-muted">
              {totals.taxBehavior === "inclusive"
                ? "Darin enthaltene Umsatzsteuer"
                : "Umsatzsteuer"}
            </dt>
            <dd className="font-semibold text-navy">
              {formatPrice(totals.tax, totals.currency)}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-line pt-2 text-base">
            <dt className="font-extrabold text-navy">Gesamtbetrag</dt>
            <dd className="text-xl font-extrabold text-navy">
              {formatPrice(totals.total, totals.currency)}
            </dd>
          </div>
        </dl>
        <p className="mt-1 text-sm text-muted">Einmalzahlung ohne Abo</p>
      </section>
      {!payableTotal ? (
        <p role="alert" className="text-sm text-danger">
          Der Gesamtbetrag ist ungültig. Bitte kontaktiere den{" "}
          <Link className="font-bold underline" href="/kontakt">
            Support
          </Link>
          .
        </p>
      ) : !checkout.canConfirm && !processing ? (
        <p className="text-sm text-muted" role="status">
          Wähle eine Zahlungsart und ergänze die fehlenden Angaben, um zu
          bestellen.
        </p>
      ) : null}
      <Button
        type="button"
        size="lg"
        className="w-full px-2 text-sm min-[375px]:px-4 min-[375px]:text-base"
        onClick={() => void confirm()}
        disabled={
          processing ||
          applyingPromotion ||
          cancelling ||
          !payableTotal ||
          !checkout.canConfirm
        }
      >
        {processing ? (
          <>
            <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
            Zahlung wird verarbeitet …
          </>
        ) : (
          <>
            <LockKeyhole
              className="hidden size-5 shrink-0 min-[375px]:block"
              aria-hidden="true"
            />
            Zahlungspflichtig bestellen
          </>
        )}
      </Button>
      <CancelPaymentButton
        onCancel={onCancel}
        cancelling={cancelling}
        disabled={processing || applyingPromotion}
      />
    </div>
  );
}

function PaymentStep({
  product,
  billing,
  publishableKey,
  consentVersion,
  onBack,
  onRestart,
  onSessionOpenChange,
  onOperationChange,
  onCancelled,
  resumePayment,
}: {
  product: PublicProduct;
  billing: BillingValues;
  publishableKey: string;
  consentVersion: string;
  onBack: () => void;
  onRestart: () => void;
  onSessionOpenChange: (open: boolean) => void;
  onOperationChange: (operation: PaymentOperation | null) => void;
  onCancelled: (outcome: "cancelled" | "expired") => void;
  resumePayment: boolean;
}) {
  const [terms, setTerms] = useState(resumePayment);
  const [privacyNoticeAcknowledged, setPrivacyNoticeAcknowledged] =
    useState(resumePayment);
  const [earlyAccess, setEarlyAccess] = useState(resumePayment);
  const [consentErrors, setConsentErrors] = useState(false);
  const [error, setError] = useState("");
  const [recoveryRequired, setRecoveryRequired] = useState(false);
  const [creating, setCreating] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [session, setSession] = useState<{
    clientSecret: string;
    sessionId: string;
    expiresAt: number;
    product: PublicProduct;
    totals: CheckoutTotals;
  } | null>(null);
  const stripePromise = useMemo(
    () => (publishableKey ? loadStripe(publishableKey) : Promise.resolve(null)),
    [publishableKey],
  );
  const checkoutProviderOptions = useMemo<StripeCheckoutElementsSdkOptions>(
    () => ({
      // The provider is rendered only while a session exists. The empty value
      // keeps hook ordering stable before that point and is never sent to
      // Stripe.
      clientSecret: session?.clientSecret ?? "",
      elementsOptions: { appearance: checkoutElementsAppearance },
    }),
    [session?.clientSecret],
  );
  const router = useRouter();
  const operationInFlightRef = useRef<PaymentOperation | null>(null);
  const resumeAttemptedRef = useRef(false);
  const paymentArea = useRef<HTMLDivElement>(null);
  const paymentError = useRef<HTMLDivElement>(null);
  const sessionId = session?.sessionId;
  // The provider remounts on a promotion. Only the first ready event
  // matters, even when consent changes before the replacement loads.
  const paymentReady = useRef(false);

  useEffect(() => {
    // The opening button disappears together with the consent fields. Keep the
    // new payment area in view even before the Stripe iframe has a height.
    if (!sessionId) return;
    paymentArea.current?.focus({ preventScroll: true });
    paymentArea.current?.scrollIntoView?.({
      block: "start",
      behavior: "instant",
    });
  }, [sessionId]);

  useEffect(() => {
    if (!error) return;
    paymentError.current?.focus({ preventScroll: true });
    paymentError.current?.scrollIntoView?.({
      block: "nearest",
      behavior: "instant",
    });
  }, [error]);

  const startOperation = useCallback(
    (operation: PaymentOperation) => {
      if (operationInFlightRef.current) return false;
      operationInFlightRef.current = operation;
      onOperationChange(operation);
      return true;
    },
    [onOperationChange],
  );

  const endOperation = useCallback(
    (operation: PaymentOperation) => {
      if (operationInFlightRef.current !== operation) return;
      operationInFlightRef.current = null;
      onOperationChange(null);
    },
    [onOperationChange],
  );

  async function requestPaymentSession(
    operation: "preparing" | "discounting",
    requestedPromotionCode?: string,
  ): Promise<boolean> {
    if (!startOperation(operation)) return false;
    if (operation === "preparing") setCreating(true);
    setError("");
    setRecoveryRequired(false);
    setConsentErrors(false);
    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const response = await fetch("/api/checkout/intent/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...billing,
            termsAccepted: terms && privacyNoticeAcknowledged,
            earlyAccessAccepted: earlyAccess,
            promotionCode: requestedPromotionCode?.trim() || undefined,
            consentVersion,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          clientSecret?: string;
          sessionId?: string;
          expiresAt?: number;
          product?: PublicProduct;
          totals?: unknown;
          error?: string;
          message?: string;
          retryAfter?: number;
          redirectUrl?: string;
        };
        if (
          data.error === "checkout_payment_pending" &&
          data.redirectUrl?.startsWith("/zahlung-erfolgreich?session_id=cs_")
        ) {
          router.replace(data.redirectUrl);
          return false;
        }
        if (
          data.error === "checkout_session_already_open" ||
          data.error === "checkout_session_immutable"
        ) {
          setRecoveryRequired(true);
        }
        if (
          response.status === 409 &&
          data.error === "checkout_in_progress" &&
          attempt === 0
        ) {
          const headerDelay = Number(response.headers.get("retry-after"));
          const retryAfter = Math.min(
            95,
            Math.max(
              1,
              Number.isFinite(data.retryAfter)
                ? data.retryAfter!
                : Number.isFinite(headerDelay)
                  ? headerDelay
                  : 2,
            ),
          );
          setError(
            `Wir laden die Zahlung in ${retryAfter} Sekunden automatisch neu …`,
          );
          await new Promise((resolve) =>
            window.setTimeout(resolve, retryAfter * 1000),
          );
          setError("");
          continue;
        }
        if (
          response.status === 401 ||
          response.status === 410 ||
          [
            "checkout_intent_required",
            "checkout_intent_invalid",
            "checkout_intent_expired",
            "checkout_session_expired",
          ].includes(data.error ?? "")
        ) {
          onSessionOpenChange(false);
          onCancelled("expired");
          return false;
        }
        const totals = parseCheckoutTotals(data.totals);
        if (
          !response.ok ||
          !data.clientSecret ||
          !data.sessionId ||
          !Number.isSafeInteger(data.expiresAt) ||
          (data.expiresAt ?? 0) * 1000 <= Date.now() ||
          !data.product ||
          !totals
        ) {
          setError(
            data.message ??
              "Die sichere Zahlung konnte nicht vorbereitet werden. Bitte versuche es erneut.",
          );
          return false;
        }
        setSession({
          clientSecret: data.clientSecret,
          sessionId: data.sessionId,
          expiresAt: data.expiresAt!,
          product: data.product,
          totals,
        });
        onSessionOpenChange(true);
        if (operation === "preparing") {
          trackEvent("checkout_payment_form_opened");
        }
        return true;
      }
    } catch {
      setError(
        requestedPromotionCode
          ? "Wir konnten den Rabattcode nicht prüfen. Prüfe deine Verbindung und versuche es erneut."
          : "Wir konnten die Zahlung nicht öffnen. Prüfe deine Verbindung und versuche es erneut.",
      );
      return false;
    } finally {
      if (operation === "preparing") setCreating(false);
      endOperation(operation);
    }
    return false;
  }

  async function preparePayment() {
    if (!terms || !privacyNoticeAcknowledged || !earlyAccess) {
      setConsentErrors(true);
      const missing = !terms
        ? "terms"
        : !privacyNoticeAcknowledged
          ? "privacy-notice"
          : "early-access";
      document.getElementById(missing)?.focus();
      return;
    }
    await requestPaymentSession("preparing");
  }

  async function applyPromotion(promotionCode: string): Promise<boolean> {
    return requestPaymentSession("discounting", promotionCode);
  }

  useEffect(() => {
    if (!resumePayment || resumeAttemptedRef.current) return;
    resumeAttemptedRef.current = true;
    void preparePayment();
    // The return flow must reuse the exact billing and consent snapshot once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumePayment]);

  const cancelPayment = useCallback(async () => {
    if (!startOperation("cancelling")) return;
    setCancelling(true);
    setError("");
    try {
      const response = await fetch("/api/checkout/intent/cancel", {
        method: "POST",
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectUrl?: string;
        message?: string;
      };
      if (!response.ok) {
        if (
          response.status === 401 ||
          response.status === 410 ||
          [
            "checkout_intent_required",
            "checkout_intent_invalid",
            "checkout_intent_expired",
          ].includes(data.error ?? "")
        ) {
          setSession(null);
          onSessionOpenChange(false);
          onCancelled("expired");
          return;
        }
        setError(
          data.message ??
            "Die Buchung konnte nicht abgebrochen werden. Bitte versuche es erneut.",
        );
        return;
      }
      trackEvent("checkout_cancelled");
      setSession(null);
      onSessionOpenChange(false);
      onCancelled(
        data.redirectUrl?.includes("payment=expired") ? "expired" : "cancelled",
      );
    } catch {
      setError(
        "Der Checkout ist noch offen. Prüfe deine Verbindung und versuche es erneut.",
      );
    } finally {
      setCancelling(false);
      endOperation("cancelling");
    }
  }, [endOperation, onCancelled, onSessionOpenChange, startOperation]);

  useEffect(() => {
    if (!session) return;
    const millisecondsUntilExpiry = Math.max(
      0,
      session.expiresAt * 1000 - Date.now() + 1_500,
    );
    const timer = window.setTimeout(
      () => void cancelPayment(),
      millisecondsUntilExpiry,
    );
    return () => window.clearTimeout(timer);
  }, [cancelPayment, session]);

  useEffect(() => {
    if (!session || session.totals.status === "ready") return;

    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sessionId = session.sessionId;

    async function refreshTotals() {
      attempts += 1;
      try {
        const response = await fetch(
          `/api/checkout/intent/session?session_id=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        const data = (await response.json().catch(() => ({}))) as {
          sessionId?: string;
          sessionStatus?: string;
          totals?: unknown;
          message?: string;
        };
        const totals = parseCheckoutTotals(data.totals);
        if (!response.ok || data.sessionId !== sessionId || !totals) {
          throw new Error(
            data.message ?? "Die Zahlungssumme ist noch nicht verfügbar.",
          );
        }
        if (cancelled) return;
        if (data.sessionStatus === "expired") {
          setError(
            "Die Zahlungssitzung ist abgelaufen. Bitte öffne die sichere Zahlung erneut.",
          );
          setSession(null);
          onSessionOpenChange(false);
          return;
        }
        if (totals.status === "ready") {
          setSession((current) =>
            current?.sessionId === sessionId ? { ...current, totals } : current,
          );
          return;
        }
        if (
          attempts >= 2 &&
          totals.automaticTaxStatus === "requires_location_inputs"
        ) {
          setError(
            "Stripe konnte die Steuer für diese Adresse nicht berechnen. Bitte brich die Buchung ab und prüfe beim Neustart deine Rechnungsadresse.",
          );
          return;
        }
        if (totals.automaticTaxStatus === "failed") {
          setError(
            "Stripe konnte die Steuer nicht berechnen. Bitte brich die Buchung ab und versuche es erneut.",
          );
          return;
        }
      } catch {
        // A short Stripe delay or transient network error is safe to retry.
      }

      if (attempts >= 15) {
        setError(
          "Der Gesamtbetrag wurde nicht bestätigt. Bitte brich die Buchung ab und starte sie neu.",
        );
        return;
      }
      timer = setTimeout(() => void refreshTotals(), 2000);
    }

    timer = setTimeout(() => void refreshTotals(), 1000);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [onSessionOpenChange, session]);

  return (
    <div
      ref={paymentArea}
      className="min-w-0 space-y-5 focus-visible:outline-none"
      tabIndex={session ? -1 : undefined}
      role={session ? "region" : undefined}
      aria-label={session ? "Zahlung und Bestellübersicht" : undefined}
    >
      {!session ? (
        <>
          <div className="rounded-xl border border-line bg-ivory/60 p-4">
            <PaymentCourse product={product} />
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-line pt-3">
              <p className="text-sm font-bold text-navy">
                Einmalzahlung ohne Abo
              </p>
              {product.unitAmount !== null && (
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <p className="text-lg font-extrabold text-navy tabular-nums">
                    {formatPrice(product.unitAmount, product.currency)}
                  </p>
                  <span className="text-xs text-muted">
                    {product.taxBehavior === "inclusive"
                      ? "inkl. MwSt."
                      : product.taxBehavior === "exclusive"
                        ? "zzgl. MwSt."
                        : "Steuerangabe vor Bestellung"}
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="space-y-2 [overflow-wrap:anywhere]">
            <Checkbox
              id="terms"
              disabled={creating}
              aria-label="Ich akzeptiere die AGB."
              checked={terms}
              onChange={(event) => setTerms(event.target.checked)}
              error={
                consentErrors && !terms
                  ? "Diese Zustimmung ist erforderlich."
                  : undefined
              }
              label={
                <>
                  Ich akzeptiere die{" "}
                  <Link
                    className="font-bold underline decoration-gold underline-offset-4"
                    href="/agb"
                    target="_blank"
                  >
                    AGB
                  </Link>
                  .
                </>
              }
            />
            <Checkbox
              id="privacy-notice"
              disabled={creating}
              aria-label="Ich habe die Datenschutzerklärung zur Kenntnis genommen."
              checked={privacyNoticeAcknowledged}
              onChange={(event) =>
                setPrivacyNoticeAcknowledged(event.target.checked)
              }
              error={
                consentErrors && !privacyNoticeAcknowledged
                  ? "Diese Kenntnisnahme ist erforderlich."
                  : undefined
              }
              label={
                <>
                  Ich habe die{" "}
                  <Link
                    className="font-bold underline decoration-gold underline-offset-4"
                    href="/datenschutz"
                    target="_blank"
                  >
                    Datenschutzerklärung
                  </Link>{" "}
                  zur Kenntnis genommen.
                </>
              }
            />
            <Checkbox
              id="early-access"
              disabled={creating}
              checked={earlyAccess}
              onChange={(event) => setEarlyAccess(event.target.checked)}
              error={
                consentErrors && !earlyAccess
                  ? "Diese ausdrückliche Erklärung ist für den sofortigen Zugang erforderlich."
                  : undefined
              }
              label={EARLY_ACCESS_ACCEPTANCE_TEXT}
            />
          </div>
          {error && (
            <div
              ref={paymentError}
              tabIndex={-1}
              className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm leading-6 text-danger"
              role="alert"
            >
              <p>{error}</p>
              {recoveryRequired && (
                <button
                  type="button"
                  className="mt-3 font-bold text-navy underline decoration-gold underline-offset-4"
                  onClick={onRestart}
                >
                  Buchung neu beginnen
                </button>
              )}
            </div>
          )}
          <p className="text-sm leading-6 text-muted">
            Nach dem Öffnen wählst du die Zahlungsart und kannst einen
            Rabattcode einlösen. Erst danach bestellst du verbindlich.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button
              variant="ghost"
              size="lg"
              onClick={onBack}
              disabled={creating || cancelling}
            >
              <ArrowLeft className="size-5" aria-hidden="true" />
              Zurück
            </Button>
            <Button
              size="lg"
              className="px-3 sm:px-7"
              onClick={preparePayment}
              aria-busy={creating}
              disabled={creating || !publishableKey}
            >
              {creating ? (
                <LoaderCircle
                  className="size-5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <LockKeyhole className="size-5" aria-hidden="true" />
              )}
              {creating ? "Zahlung wird geöffnet …" : "Sichere Zahlung öffnen"}
            </Button>
          </div>
          {!publishableKey && (
            <p className="text-sm text-danger" role="alert">
              Die Zahlung ist gerade nicht verfügbar. Bitte versuche es später
              erneut.
            </p>
          )}
        </>
      ) : session.totals.status !== "ready" ? (
        <div className="space-y-4">
          <div
            className="grid min-h-32 place-items-center rounded-xl border border-line bg-white p-5 text-center"
            role="status"
          >
            <div>
              {error ? (
                <AlertCircle
                  className="mx-auto size-7 text-danger"
                  aria-hidden="true"
                />
              ) : (
                <LoaderCircle
                  className="mx-auto size-7 animate-spin text-gold"
                  aria-hidden="true"
                />
              )}
              {error ? (
                <div
                  ref={paymentError}
                  tabIndex={-1}
                  className="mt-2 text-sm leading-6 text-danger"
                  role="alert"
                >
                  {error}
                </div>
              ) : (
                <p className="mt-3 text-sm font-bold text-navy">
                  Stripe berechnet Steuer und Gesamtbetrag …
                </p>
              )}
            </div>
          </div>
          <CancelPaymentButton
            onCancel={() => void cancelPayment()}
            cancelling={cancelling}
          />
        </div>
      ) : (
        <CheckoutElementsProvider
          key={session.sessionId}
          stripe={stripePromise}
          options={checkoutProviderOptions}
        >
          {error && (
            <div
              ref={paymentError}
              tabIndex={-1}
              className="mb-4 rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm leading-6 text-danger"
              role="alert"
            >
              {error}
            </div>
          )}
          <PaymentPanel
            sessionId={session.sessionId}
            billing={billing}
            product={session.product}
            totals={session.totals}
            onError={setError}
            onApplyPromotion={applyPromotion}
            onCancel={() => void cancelPayment()}
            onOperationStart={startOperation}
            onOperationEnd={endOperation}
            onPaymentReady={() => {
              if (paymentReady.current) return;
              paymentReady.current = true;
              funnelStep("swv_payment_ready");
            }}
            cancelling={cancelling}
          />
        </CheckoutElementsProvider>
      )}
    </div>
  );
}

export function CheckoutFlow({
  product,
  publishableKey,
  consentVersion,
  resumePayment = false,
}: {
  product: PublicProduct;
  publishableKey: string;
  consentVersion: string;
  resumePayment?: boolean;
}) {
  const [step, setStep] = useState(1);
  const activeFlow = useRef<HTMLDivElement>(null);
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const lastStep = useRef(step);
  useEffect(() => {
    if (step === lastStep.current) return;
    lastStep.current = step;
    stepTitle.current?.focus({ preventScroll: true });
    if (
      activeFlow.current &&
      activeFlow.current.getBoundingClientRect().top < 0
    )
      activeFlow.current.scrollIntoView?.({
        block: "start",
        behavior: "instant",
      });
  }, [step]);
  const [identity, setIdentity] = useState<AccountValues | null>(null);
  const readBillingDraft = useRef<() => BillingFormValues>(null);
  const [draft, setDraft] = useState<BillingFormValues | null>(null);
  const [billing, setBilling] = useState<BillingValues | null>(null);
  const [restoredPayment, setRestoredPayment] = useState(false);
  const paymentSessionOpenRef = useRef(false);
  const paymentOperationRef = useRef<PaymentOperation | null>(null);
  const navigationInFlightRef = useRef(false);
  const [paymentOperation, setPaymentOperation] =
    useState<PaymentOperation | null>(null);
  const [navigating, setNavigating] = useState(false);
  const [navigationError, setNavigationError] = useState("");

  const handlePaymentSessionOpenChange = useCallback((open: boolean) => {
    paymentSessionOpenRef.current = open;
  }, []);

  const handlePaymentOperationChange = useCallback(
    (operation: PaymentOperation | null) => {
      paymentOperationRef.current = operation;
      setPaymentOperation(operation);
    },
    [],
  );

  const resetLocalCheckout = useCallback(
    (outcome?: "cancelled" | "expired", editing = false) => {
      if (!editing) setIdentity(null);
      setDraft(editing ? (readBillingDraft.current?.() ?? billing) : null);
      setBilling(null);
      setRestoredPayment(false);
      paymentSessionOpenRef.current = false;
      paymentOperationRef.current = null;
      setPaymentOperation(null);
      setNavigationError("");
      setStep(1);
      window.history.replaceState(
        null,
        "",
        outcome ? `/checkout?payment=${outcome}` : "/checkout",
      );
    },
    [billing],
  );

  async function navigateToPreviousStep(targetStep: number) {
    if (navigationInFlightRef.current || paymentOperationRef.current) return;
    setNavigationError("");
    if (targetStep === 2 && step === 3 && !paymentSessionOpenRef.current) {
      setRestoredPayment(false);
      setStep(2);
      return;
    }

    navigationInFlightRef.current = true;
    setNavigating(true);
    try {
      const response = await fetch("/api/checkout/intent/cancel", {
        method: "POST",
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      const alreadyClosed =
        response.status === 401 ||
        response.status === 410 ||
        [
          "checkout_intent_required",
          "checkout_intent_invalid",
          "checkout_intent_expired",
        ].includes(data.error ?? "");
      if (!response.ok && !alreadyClosed) {
        setNavigationError(
          data.message ??
            "Deine Angaben konnten nicht zum Bearbeiten geöffnet werden. Bitte versuche es erneut.",
        );
        return;
      }
      if (targetStep === 2 && identity && response.ok) {
        // The invoice on an open payment is immutable. Only after the server
        // has closed it can the same participant edit a fresh invoice.
        try {
          await submitContact(identity);
          paymentSessionOpenRef.current = false;
          setRestoredPayment(false);
          setStep(2);
          window.history.replaceState(null, "", "/checkout");
          return;
        } catch {
          resetLocalCheckout(undefined, true);
          setNavigationError("Bitte bestätige deine Kontaktdaten noch einmal.");
          return;
        }
      }
      // Editing cancels the server binding. Retain the draft only in this tab.
      resetLocalCheckout(undefined, true);
    } catch {
      setNavigationError(
        "Die Angaben konnten wegen einer Netzwerkstörung nicht zurückgesetzt werden.",
      );
    } finally {
      navigationInFlightRef.current = false;
      setNavigating(false);
    }
  }
  const unavailable =
    !product.available ||
    product.unitAmount === null ||
    !product.currency ||
    !consentVersion;
  useEffect(() => {
    if (unavailable || resumePayment) cancelFunnelNavigation();
  }, [unavailable, resumePayment]);

  if (unavailable) {
    return (
      <div
        className="rounded-2xl border border-gold/30 bg-gold/5 p-6"
        role="status"
      >
        <h2 className="font-serif text-2xl font-semibold text-navy">
          Die Buchung ist derzeit noch nicht freigegeben
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Preis, Kursinhalte und Rechtstexte müssen vollständig bestätigt sein,
          bevor persönliche Daten erfasst oder eine Zahlung geöffnet werden.
          Bitte versuche es später erneut oder wende dich an den Support.
        </p>
        <Link
          href="/kontakt"
          className="mt-4 inline-flex font-bold text-navy underline decoration-gold underline-offset-4"
        >
          Support kontaktieren
        </Link>
      </div>
    );
  }
  return (
    <div ref={activeFlow} data-checkout-step={step}>
      <StepIndicator
        step={step}
        onNavigate={(targetStep) => void navigateToPreviousStep(targetStep)}
        navigating={navigating || paymentOperation !== null}
      />
      {navigationError && (
        <p
          className="mt-5 rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm leading-6 text-danger"
          role="alert"
        >
          {navigationError}
        </p>
      )}
      {navigating && (
        <p role="status" className="mt-3 text-sm text-muted">
          Deine Angaben werden zum Bearbeiten geöffnet …
        </p>
      )}
      <div
        inert={navigating}
        className="mt-4 border-t border-line pt-5 sm:mt-6 sm:pt-7"
      >
        <h2
          ref={stepTitle}
          tabIndex={-1}
          className="mb-3 font-serif text-[1.65rem] font-semibold tracking-[-0.025em] text-navy outline-none sm:mb-4 sm:text-3xl"
        >
          {step === 1
            ? "Wer nimmt teil?"
            : step === 2
              ? "Rechnungsdaten"
              : "Sicher bezahlen"}
        </h2>
        {step === 1 && (
          <AccountStep
            initialIdentity={identity}
            onSignedOut={() => {
              setDraft(null);
              setIdentity(null);
            }}
            resumePayment={resumePayment}
            onResumePayment={(resumedIdentity, resumedBilling) => {
              setIdentity(resumedIdentity);
              setRestoredPayment(true);
              setBilling(resumedBilling);
              setStep(3);
            }}
            onComplete={(value, submitted) => {
              if (!submitted || identity?.email !== value.email) {
                setDraft(null);
              } else if (
                draft &&
                draft.firstName === identity.firstName &&
                draft.lastName === identity.lastName
              ) {
                setDraft({
                  ...draft,
                  firstName: value.firstName,
                  lastName: value.lastName,
                });
              }
              setIdentity(value);
              setStep(2);
              if (submitted && activeFlow.current?.isConnected) {
                trackEvent("checkout_identity_completed");
                funnelStep("swv_identity_complete");
              }
            }}
          />
        )}
        {step === 2 && identity && (
          <BillingStep
            identity={identity}
            readDraft={readBillingDraft}
            initialValues={billing ?? draft}
            onBack={() => void navigateToPreviousStep(1)}
            onComplete={(value) => {
              setBilling(value);
              setStep(3);
              if (!activeFlow.current?.isConnected) return;
              trackEvent("checkout_billing_completed");
              funnelStep("swv_billing_complete");
            }}
          />
        )}
        {step === 3 && identity && billing && (
          <PaymentStep
            product={product}
            billing={billing}
            publishableKey={publishableKey}
            consentVersion={consentVersion}
            onBack={() => void navigateToPreviousStep(2)}
            onRestart={() => void navigateToPreviousStep(1)}
            onSessionOpenChange={handlePaymentSessionOpenChange}
            onOperationChange={handlePaymentOperationChange}
            onCancelled={resetLocalCheckout}
            resumePayment={restoredPayment}
          />
        )}
      </div>
    </div>
  );
}
