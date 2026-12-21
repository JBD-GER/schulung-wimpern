import { z } from "zod";

import { requireUser } from "@/lib/server/auth";
import { checkoutOrderStatus } from "@/lib/server/checkout-order-status";
import { jsonError } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rate-limit";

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
    return await checkoutOrderStatus({ userId: user.id, sessionId });
  } catch (error) {
    return jsonError(error);
  }
}
