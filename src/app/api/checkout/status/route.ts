import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { paidConversionValueCents } from "@/lib/server/checkout-conversion";
import { HttpError, jsonError, noStoreHeaders } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const querySchema = z.string().min(8).max(255);

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const sessionId = querySchema.parse(
      new URL(request.url).searchParams.get("session_id"),
    );
    await enforceRateLimit({
      bucket: "checkout-status",
      subject: user.id,
      maximum: 80,
      windowSeconds: 600,
    });
    const admin = getSupabaseAdmin();
    const { data: order, error: orderError } = await admin
      .from("orders")
      .select(
        "id,user_id,course_id,payment_status,amount_total,currency,tax_amount,billing_snapshot,payment_source,paid_at,refunded_at,stripe_checkout_session_id,stripe_payment_intent_id",
      )
      .eq("user_id", user.id)
      .eq("stripe_checkout_session_id", sessionId)
      .maybeSingle();
    if (orderError) {
      throw new HttpError(
        503,
        "Die Bestelldaten konnten derzeit nicht geladen werden.",
      );
    }
    if (!order) {
      return Response.json(
        { status: "failed" },
        { status: 404, headers: noStoreHeaders() },
      );
    }
    const revokedResponse = () =>
      Response.json(
        {
          status: "revoked",
          message:
            "Diese Zahlung ist erfasst, der zugehörige Kurszugang wurde jedoch administrativ gesperrt. Bitte starte keine weitere Zahlung und kontaktiere den Support.",
        },
        { headers: noStoreHeaders() },
      );
    const { data: orderEnrollment, error: enrollmentError } = await admin
      .from("enrollments")
      .select("user_id,status,access_type")
      .eq("user_id", user.id)
      .eq("order_id", order.id)
      .maybeSingle();
    if (enrollmentError) {
      throw new HttpError(
        503,
        "Der Zugangsstatus konnte derzeit nicht geladen werden.",
      );
    }
    if (orderEnrollment?.status === "revoked") {
      return revokedResponse();
    }
    let hasEnrollment = ["active", "completed"].includes(
      orderEnrollment?.status ?? "",
    );
    let duplicatePayment = false;
    if (!hasEnrollment && order.payment_status === "paid" && order.course_id) {
      const { data: courseEnrollment, error: courseEnrollmentError } =
        await admin
          .from("enrollments")
          .select("status")
          .eq("user_id", user.id)
          .eq("course_id", order.course_id)
          .in("status", ["active", "completed"])
          .maybeSingle();
      if (courseEnrollmentError) {
        throw new HttpError(
          503,
          "Der Zugangsstatus konnte derzeit nicht geladen werden.",
        );
      }
      if (!courseEnrollment) {
        const { data: revokedEnrollment, error: revokedEnrollmentError } =
          await admin
            .from("enrollments")
            .select("status")
            .eq("user_id", user.id)
            .eq("course_id", order.course_id)
            .eq("status", "revoked")
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (revokedEnrollmentError) {
          throw new HttpError(
            503,
            "Der Zugangsstatus konnte derzeit nicht geladen werden.",
          );
        }
        if (revokedEnrollment) return revokedResponse();
      }
      hasEnrollment = Boolean(courseEnrollment);
      duplicatePayment = Boolean(courseEnrollment);
    }
    if (hasEnrollment && order.payment_status === "paid") {
      const snapshot =
        typeof order.billing_snapshot === "object" &&
        order.billing_snapshot !== null
          ? (order.billing_snapshot as Record<string, unknown>)
          : {};
      return Response.json(
        {
          status: "active",
          redirectUrl: "/dashboard",
          duplicatePayment,
          message: duplicatePayment
            ? "Diese Zahlung ist bestätigt und dein Schulungszugang ist bereits aktiv. Wir haben eine mögliche Doppelzahlung erkannt. Bitte prüfe deine Bestellungen und kontaktiere den Support; starte keine weitere Zahlung."
            : "Deine Zahlung ist bestätigt und dein Schulungsplatz ist freigeschaltet. Prüfe hier noch einmal deine Bestelldaten.",
          order: {
            transactionId: order.id,
            productName:
              typeof snapshot.productName === "string"
                ? snapshot.productName
                : null,
            amountTotal: order.amount_total,
            currency: order.currency,
            taxAmount: order.tax_amount,
            conversionValueCents: duplicatePayment
              ? null
              : await paidConversionValueCents(order, orderEnrollment),
          },
        },
        { headers: noStoreHeaders() },
      );
    }
    if (
      ["failed", "expired", "refunded", "disputed"].includes(
        order.payment_status,
      )
    ) {
      return Response.json({ status: "failed" }, { headers: noStoreHeaders() });
    }
    return Response.json({ status: "pending" }, { headers: noStoreHeaders() });
  } catch (error) {
    return jsonError(error);
  }
}
