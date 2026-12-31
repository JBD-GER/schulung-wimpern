import "server-only";

import { COURSE } from "@/data/course";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

import { paidConversionValueCents } from "./checkout-conversion";
import { HttpError, noStoreHeaders } from "./http";

// Both the browser handoff and a later authenticated receipt lookup must
// establish access separately from the payment, including after a revocation.
export async function checkoutOrderStatus({
  userId,
  sessionId,
  orderId,
  welcome = false,
}: {
  userId: string;
  sessionId: string;
  orderId?: string;
  welcome?: boolean;
}): Promise<Response> {
  const admin = getSupabaseAdmin();
  const query = admin
    .from("orders")
    .select(
      "id,user_id,course_id,payment_status,amount_total,currency,tax_amount,billing_snapshot,payment_source,paid_at,refunded_at,stripe_checkout_session_id,stripe_payment_intent_id,enrollments!enrollments_order_id_fkey(user_id,status,access_type)",
    )
    .eq("user_id", userId)
    .eq("stripe_checkout_session_id", sessionId)
    .eq("enrollments.user_id", userId);
  if (orderId) query.eq("id", orderId);
  const { data: order, error: orderError } = await query.maybeSingle();
  if (orderError || (orderId && !order)) {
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
  if (order.enrollments.length > 1) {
    throw new HttpError(
      503,
      "Der Zugangsstatus konnte derzeit nicht eindeutig ermittelt werden.",
    );
  }
  const orderEnrollment = order.enrollments[0] ?? null;
  if (orderEnrollment?.status === "revoked") {
    return revokedResponse();
  }
  let hasEnrollment = ["active", "completed"].includes(
    orderEnrollment?.status ?? "",
  );
  let duplicatePayment = false;
  if (!hasEnrollment && order.payment_status === "paid" && order.course_id) {
    const { data: courseEnrollment, error: courseEnrollmentError } = await admin
      .from("enrollments")
      .select("status")
      .eq("user_id", userId)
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
          .eq("user_id", userId)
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
    if (order.amount_total === null || !order.currency) {
      throw new HttpError(
        503,
        "Die bezahlte Bestellung kann noch nicht geladen werden.",
      );
    }
    const snapshot =
      typeof order.billing_snapshot === "object" &&
      order.billing_snapshot !== null
        ? (order.billing_snapshot as Record<string, unknown>)
        : {};
    return Response.json(
      {
        status: "active",
        redirectUrl:
          welcome && !duplicatePayment
            ? "/dashboard?willkommen=1"
            : "/dashboard",
        duplicatePayment,
        message: duplicatePayment
          ? "Diese Zahlung ist bestätigt und dein Schulungszugang ist bereits aktiv. Wir haben eine mögliche Doppelzahlung erkannt. Bitte prüfe deine Bestellungen und kontaktiere den Support. Starte keine weitere Zahlung."
          : "Deine Zahlung ist bestätigt. Du kannst jetzt mit dem Kurs starten.",
        order: {
          transactionId: order.id,
          productName:
            typeof snapshot.productName === "string" &&
            snapshot.productName.trim()
              ? snapshot.productName
              : COURSE.productName,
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
    ["failed", "expired", "refunded", "disputed"].includes(order.payment_status)
  ) {
    return Response.json({ status: "failed" }, { headers: noStoreHeaders() });
  }
  if (order.payment_status === "paid") {
    return Response.json(
      {
        status: "pending",
        message:
          "Deine Zahlung ist bestätigt. Wir prüfen noch deinen Schulungszugang. Bitte starte keine weitere Zahlung.",
      },
      { headers: noStoreHeaders() },
    );
  }
  return Response.json({ status: "pending" }, { headers: noStoreHeaders() });
}
