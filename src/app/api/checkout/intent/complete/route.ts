import { randomUUID } from "node:crypto";

import { z } from "zod";

import { getCurrentUser } from "@/lib/server/auth";
import { observeAuthSession } from "@/lib/server/auth-sessions";
import {
  clearCheckoutIntentCookie,
  requireCheckoutIntent,
} from "@/lib/server/checkout-intent";
import { checkoutOrderStatus } from "@/lib/server/checkout-order-status";
import {
  HttpError,
  assertSameOrigin,
  jsonError,
  noStoreHeaders,
  readJson,
} from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { reconcileStripeCheckoutSession } from "@/lib/server/stripe-webhook";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const inputSchema = z.object({
  sessionId: z
    .string()
    .trim()
    .regex(/^cs_(?:test_|live_)?[A-Za-z0-9_]+$/)
    .max(255),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = inputSchema.parse(await readJson(request));
    let intent = await requireCheckoutIntent({ includeExpired: true });
    await enforceRateLimit({
      bucket: "checkout-intent-complete",
      subject: intent.id,
      maximum: 80,
      windowSeconds: 600,
    });
    if (intent.stripe_checkout_session_id !== input.sessionId) {
      throw new HttpError(
        404,
        "Die Zahlungsbestätigung gehört nicht zu diesem Checkout.",
        "checkout_session_not_found",
      );
    }

    if (
      intent.status !== "provisioned" ||
      !intent.auth_user_id ||
      !intent.provisioned_order_id
    ) {
      let reconciliationStatus: "paid" | "pending" | "open" = "pending";
      try {
        // The browser cookie and the immutable local Session binding were
        // checked above. Re-read Stripe's authoritative objects and run the
        // exact same evidence validation as the webhook, so a successfully
        // captured payment cannot remain stranded when a webhook is delayed.
        reconciliationStatus = await reconcileStripeCheckoutSession(
          input.sessionId,
        );
      } catch (error) {
        if (
          !(error instanceof HttpError) ||
          error.code !== "checkout_provisioning_in_progress"
        ) {
          throw error;
        }
        // A concurrent webhook already owns the provisioning lease. Reload
        // below and report pending until that idempotent operation commits.
      }
      intent = await requireCheckoutIntent({ includeExpired: true });
      if (intent.stripe_checkout_session_id !== input.sessionId) {
        throw new HttpError(
          404,
          "Die Zahlungsbestätigung gehört nicht zu diesem Checkout.",
          "checkout_session_not_found",
        );
      }
      if (reconciliationStatus === "open" && intent.status === "open") {
        return Response.json(
          {
            status: "cancelled",
            redirectUrl: "/checkout?payment=cancelled&resume=payment",
            message:
              "Die externe Zahlung wurde abgebrochen. Du kannst dieselbe Zahlung erneut versuchen oder eine andere Zahlungsmethode auswählen.",
          },
          { headers: noStoreHeaders() },
        );
      }
    }
    if (["failed", "expired"].includes(intent.status)) {
      await clearCheckoutIntentCookie();
      return Response.json(
        {
          status: "failed",
          redirectUrl: `/checkout?payment=${intent.status}`,
          message:
            "Die Zahlung wurde nicht erfolgreich bestätigt. Es wurde kein Teilnehmerkonto und kein Kurszugang angelegt.",
        },
        { headers: noStoreHeaders() },
      );
    }
    if (
      intent.status !== "provisioned" ||
      !intent.auth_user_id ||
      !intent.provisioned_order_id
    ) {
      return Response.json(
        {
          status: "pending",
          message:
            intent.status === "paid" || intent.status === "provisioning"
              ? "Die Zahlung ist bestätigt. Dein Teilnehmerkonto wird jetzt sicher freigeschaltet."
              : "Deine Zahlung wird gerade von Stripe bestätigt.",
        },
        { headers: noStoreHeaders() },
      );
    }

    const currentUser = await getCurrentUser();
    if (currentUser && currentUser.id !== intent.auth_user_id) {
      throw new HttpError(
        409,
        "In diesem Browser ist ein anderes Konto angemeldet. Bitte melde es zuerst ab.",
        "checkout_account_conflict",
      );
    }
    if (new Date(intent.expires_at).getTime() <= Date.now()) {
      await clearCheckoutIntentCookie();
      if (currentUser?.id === intent.auth_user_id) {
        return await checkoutOrderStatus({
          userId: currentUser.id,
          orderId: intent.provisioned_order_id,
          sessionId: input.sessionId,
        });
      }
      throw new HttpError(
        401,
        "Die einmalige automatische Anmeldung ist abgelaufen. Dein bezahlter Zugang bleibt erhalten; melde dich an oder lege per E-Mail ein Passwort fest.",
        "checkout_bootstrap_expired",
      );
    }
    const admin = getSupabaseAdmin();
    if (!currentUser) {
      if (intent.identity_mode === "existing_authenticated") {
        throw new HttpError(
          401,
          "Dein bezahlter Zugang ist aktiv. Bitte melde dich mit deinem bestehenden Konto an.",
          "checkout_login_required",
        );
      }
      if (intent.bootstrap_consumed_at) {
        throw new HttpError(
          401,
          "Die automatische Anmeldung wurde bereits verwendet. Melde dich an oder lege per E-Mail ein Passwort fest.",
          "checkout_bootstrap_consumed",
        );
      }
      if (intent.identity_mode === "new_account_password") {
        const { data: checkoutUser, error: checkoutUserError } =
          await admin.auth.admin.getUserById(intent.auth_user_id);
        if (
          checkoutUserError ||
          !checkoutUser.user ||
          checkoutUser.user.app_metadata?.checkout_intent_id !== intent.id
        ) {
          throw new HttpError(
            503,
            "Das neu erstellte Teilnehmerkonto kann nicht sicher diesem Checkout zugeordnet werden.",
            "checkout_bootstrap_identity_mismatch",
          );
        }
      }
      const leaseToken = randomUUID();
      const { data: claimed, error: claimError } = await admin.rpc(
        "claim_checkout_intent_bootstrap",
        {
          target_intent_id: intent.id,
          expected_browser_token_hash: intent.browser_token_hash,
          requested_lease_token: leaseToken,
          lease_ttl_seconds: 60,
        },
      );
      if (claimError || claimed !== true) {
        throw new HttpError(
          409,
          "Die automatische Anmeldung wird bereits verarbeitet.",
          "checkout_bootstrap_in_progress",
        );
      }
      try {
        const { data: generated, error: linkError } =
          await admin.auth.admin.generateLink({
            type: "magiclink",
            email: intent.email,
          });
        if (
          linkError ||
          !generated.user ||
          generated.user.id !== intent.auth_user_id ||
          !generated.properties?.hashed_token
        ) {
          throw new Error("Supabase bootstrap link mismatch.");
        }
        const supabase = await createClient();
        const { data: verified, error: verificationError } =
          await supabase.auth.verifyOtp({
            token_hash: generated.properties.hashed_token,
            type: "magiclink",
          });
        if (
          verificationError ||
          !verified.user ||
          verified.user.id !== intent.auth_user_id ||
          !verified.session
        ) {
          throw new Error("Supabase bootstrap session mismatch.");
        }
        const observedSessionId = await observeAuthSession(
          request,
          intent.auth_user_id,
          verified.session,
        );
        if (!observedSessionId) {
          throw new Error("Supabase bootstrap session has no stable ID.");
        }
      } catch {
        await admin.rpc("release_checkout_intent_bootstrap", {
          target_intent_id: intent.id,
          requested_lease_token: leaseToken,
        });
        throw new HttpError(
          503,
          "Die automatische Anmeldung konnte noch nicht abgeschlossen werden. Bitte versuche es gleich erneut.",
          "checkout_bootstrap_failed",
        );
      }
      return Response.json(
        {
          status: "pending",
          message:
            "Deine sichere Teilnehmer-Sitzung wurde vorbereitet und wird jetzt abschließend bestätigt.",
        },
        { headers: noStoreHeaders() },
      );
    }
    const { data: consumed, error: consumeError } = await admin.rpc(
      "consume_checkout_intent_bootstrap",
      {
        target_intent_id: intent.id,
        expected_browser_token_hash: intent.browser_token_hash,
        authenticated_user_id: currentUser.id,
      },
    );
    if (consumeError || consumed !== true) {
      throw new HttpError(
        503,
        "Die Teilnehmer-Sitzung konnte nicht abschließend bestätigt werden.",
      );
    }
    const response = await checkoutOrderStatus({
      userId: currentUser.id,
      orderId: intent.provisioned_order_id,
      welcome: intent.identity_mode === "new_account_password",
      sessionId: input.sessionId,
    });
    await clearCheckoutIntentCookie();
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
