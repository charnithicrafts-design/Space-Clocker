import { and, eq, ne } from "drizzle-orm";
import { db } from "../db/index.js";
import { payments, user } from "../db/schema.js";

export type SyncTier = "one-time" | "premium";
export type PaymentStatus = "created" | "verified" | "captured" | "failed" | "refunded";

export const SYNC_TIERS: Record<
  SyncTier,
  { amountPaise: number; currency: "INR"; description: string; durationMonths: number | null }
> = {
  "one-time": {
    amountPaise: 1000, // ₹10
    currency: "INR",
    description: "Temporal Burst Sync",
    durationMonths: null,
  },
  premium: {
    amountPaise: 10000, // ₹100
    currency: "INR",
    description: "Quantum Uplink Sync",
    durationMonths: 3,
  },
};

export interface OrderPricingResolution {
  tier: SyncTier;
  amountPaise: number;
  currency: "INR";
}

/**
 * Resolves authoritative server-side pricing for Razorpay order creation.
 * If `tier` is provided, strictly ignores client-supplied `amount` to prevent price tampering.
 */
export function resolveOrderPricing(input: {
  tier?: unknown;
  amount?: unknown;
}): OrderPricingResolution {
  if (input.tier !== undefined && input.tier !== null) {
    if (input.tier === "one-time" || input.tier === "premium") {
      const cfg = SYNC_TIERS[input.tier];
      return {
        tier: input.tier,
        amountPaise: cfg.amountPaise,
        currency: cfg.currency,
      };
    }
    throw new Error(`Invalid sync tier: ${String(input.tier)}`);
  }

  // Fallback for legacy callers without an explicit tier
  if (typeof input.amount !== "number" || input.amount < 100) {
    throw new Error("Amount must be at least 100 paise (1 INR)");
  }

  return {
    tier: input.amount >= SYNC_TIERS.premium.amountPaise ? "premium" : "one-time",
    amountPaise: Math.round(input.amount),
    currency: "INR",
  };
}

export function computeTierExpiry(tier: SyncTier, fromDate: Date = new Date()): Date | null {
  const durationMonths = SYNC_TIERS[tier].durationMonths;
  if (!durationMonths) return null;
  const expires = new Date(fromDate.getTime());
  expires.setMonth(expires.getMonth() + durationMonths);
  return expires;
}

export function isDatabaseConfigured(): boolean {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return false;
  }
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}

export async function recordCreatedOrder(
  params: {
    orderId: string;
    tier: SyncTier;
    amountPaise: number;
    currency: string;
    userId?: string | null;
    clientId?: string | null;
  },
  dbClient: any = db
): Promise<void> {
  if (dbClient === db && !isDatabaseConfigured()) return;

  const now = new Date();
  await dbClient
    .insert(payments)
    .values({
      id: params.orderId,
      paymentId: null,
      userId: params.userId || null,
      clientId: params.clientId || null,
      tier: params.tier,
      amountPaise: params.amountPaise,
      currency: params.currency || "INR",
      status: "created",
      expiresAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();
}

export async function markPaymentVerified(
  params: {
    orderId: string;
    paymentId: string;
    tier?: SyncTier;
    userId?: string | null;
    clientId?: string | null;
  },
  dbClient: any = db
): Promise<void> {
  if (dbClient === db && !isDatabaseConfigured()) return;

  const now = new Date();
  const existing = await dbClient
    .select()
    .from(payments)
    .where(eq(payments.id, params.orderId));

  const resolvedTier: SyncTier =
    params.tier ||
    (existing[0]?.tier === "premium" ? "premium" : "one-time");
  const resolvedUserId: string | null = params.userId ?? existing[0]?.userId ?? null;
  const expiresAt = existing[0]?.expiresAt ?? computeTierExpiry(resolvedTier, now);

  if (existing.length > 0) {
    // Do not downgrade an already captured or refunded payment
    const currentStatus = existing[0].status;
    const nextStatus: PaymentStatus =
      currentStatus === "captured" || currentStatus === "refunded"
        ? currentStatus
        : "verified";

    await dbClient
      .update(payments)
      .set({
        paymentId: params.paymentId,
        status: nextStatus,
        expiresAt,
        userId: resolvedUserId,
        clientId: params.clientId ?? existing[0].clientId ?? null,
        updatedAt: now,
      })
      .where(eq(payments.id, params.orderId));
  } else {
    await dbClient.insert(payments).values({
      id: params.orderId,
      paymentId: params.paymentId,
      userId: resolvedUserId,
      clientId: params.clientId || null,
      tier: resolvedTier,
      amountPaise: SYNC_TIERS[resolvedTier].amountPaise,
      currency: "INR",
      status: "verified",
      expiresAt,
      createdAt: now,
      updatedAt: now,
    });
  }

  if (resolvedUserId) {
    await dbClient
      .update(user)
      .set({ premiumTier: true, updatedAt: now })
      .where(eq(user.id, resolvedUserId));
  }
}

export async function markPaymentCaptured(
  params: {
    orderId: string;
    paymentId: string;
    amountPaise?: number;
    currency?: string;
    tier?: SyncTier;
    userId?: string | null;
    clientId?: string | null;
  },
  dbClient: any = db
): Promise<void> {
  if (dbClient === db && !isDatabaseConfigured()) return;

  const now = new Date();
  const existing = await dbClient
    .select()
    .from(payments)
    .where(eq(payments.id, params.orderId));

  const resolvedTier: SyncTier =
    params.tier ||
    (existing[0]?.tier === "premium"
      ? "premium"
      : (params.amountPaise ?? 0) >= SYNC_TIERS.premium.amountPaise
        ? "premium"
        : "one-time");

  const resolvedUserId: string | null = params.userId ?? existing[0]?.userId ?? null;
  const expiresAt = existing[0]?.expiresAt ?? computeTierExpiry(resolvedTier, now);

  if (existing.length > 0) {
    if (existing[0].status === "refunded") return;

    await dbClient
      .update(payments)
      .set({
        paymentId: params.paymentId,
        status: "captured",
        expiresAt,
        userId: resolvedUserId,
        clientId: params.clientId ?? existing[0].clientId ?? null,
        updatedAt: now,
      })
      .where(eq(payments.id, params.orderId));
  } else {
    await dbClient.insert(payments).values({
      id: params.orderId,
      paymentId: params.paymentId,
      userId: resolvedUserId,
      clientId: params.clientId || null,
      tier: resolvedTier,
      amountPaise: params.amountPaise ?? SYNC_TIERS[resolvedTier].amountPaise,
      currency: params.currency || "INR",
      status: "captured",
      expiresAt,
      createdAt: now,
      updatedAt: now,
    });
  }

  if (resolvedUserId) {
    await dbClient
      .update(user)
      .set({ premiumTier: true, updatedAt: now })
      .where(eq(user.id, resolvedUserId));
  }
}

export async function markPaymentFailed(
  params: { orderId: string; paymentId?: string | null },
  dbClient: any = db
): Promise<void> {
  if (dbClient === db && !isDatabaseConfigured()) return;

  const now = new Date();
  await dbClient
    .update(payments)
    .set({
      paymentId: params.paymentId || null,
      status: "failed",
      updatedAt: now,
    })
    .where(and(eq(payments.id, params.orderId), eq(payments.status, "created")));
}

export async function markPaymentRefunded(
  params: { orderId?: string | null; paymentId?: string | null },
  dbClient: any = db
): Promise<void> {
  if (dbClient === db && !isDatabaseConfigured()) return;
  if (!params.orderId && !params.paymentId) return;

  const now = new Date();
  const condition = params.orderId
    ? eq(payments.id, params.orderId)
    : eq(payments.paymentId, params.paymentId!);

  const existing = await dbClient.select().from(payments).where(condition);
  if (existing.length === 0) return;

  const target = existing[0];
  await dbClient
    .update(payments)
    .set({ status: "refunded", updatedAt: now })
    .where(eq(payments.id, target.id));

  if (target.userId) {
    // Revoke premiumTier only if user has no other active verified/captured payment
    const otherActive = await dbClient
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.userId, target.userId),
          ne(payments.id, target.id)
        )
      );

    const hasRemainingEntitlement = otherActive.some(
      (p: any) => p.status === "verified" || p.status === "captured"
    );

    if (!hasRemainingEntitlement) {
      await dbClient
        .update(user)
        .set({ premiumTier: false, updatedAt: now })
        .where(eq(user.id, target.userId));
    }
  }
}
