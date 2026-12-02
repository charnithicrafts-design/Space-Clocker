import crypto from 'crypto';
import {
  markPaymentCaptured,
  markPaymentFailed,
  markPaymentRefunded,
  SyncTier,
} from './lib/payment-ledger.js';

export const config = {
  api: {
    bodyParser: false, // Required for raw webhook signature verification
  },
};

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  if (typeof aHex !== 'string' || typeof bHex !== 'string') return false;
  if (aHex.length !== bHex.length) return false;
  return crypto.timingSafeEqual(Buffer.from(aHex, 'utf8'), Buffer.from(bHex, 'utf8'));
}

async function readRawBody(req: any): Promise<string> {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  if (typeof req.body === 'string') return req.body;
  if (req.body && typeof req.body === 'object' && !req[Symbol.asyncIterator]) {
    return JSON.stringify(req.body);
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).send('Method Not Allowed');
    return;
  }

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    res.status(500).json({ error: 'Razorpay WEBHOOK_SECRET not configured on the server' });
    return;
  }

  const signature = req.headers?.['x-razorpay-signature'] || req.headers?.['X-Razorpay-Signature'];
  if (!signature || typeof signature !== 'string') {
    res.status(400).json({ error: 'Missing X-Razorpay-Signature header' });
    return;
  }

  try {
    const rawBody = await readRawBody(req);
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    if (!timingSafeHexEqual(expectedSignature, signature)) {
      res.status(400).json({ success: false, error: 'Webhook signature mismatch' });
      return;
    }

    const eventPayload = JSON.parse(rawBody);
    const event = eventPayload?.event as string | undefined;
    const paymentEntity = eventPayload?.payload?.payment?.entity;
    const refundEntity = eventPayload?.payload?.refund?.entity;

    if (event === 'payment.captured' && paymentEntity?.order_id && paymentEntity?.id) {
      const noteTier = paymentEntity.notes?.tier;
      const tier: SyncTier | undefined =
        noteTier === 'one-time' || noteTier === 'premium' ? noteTier : undefined;

      await markPaymentCaptured({
        orderId: String(paymentEntity.order_id),
        paymentId: String(paymentEntity.id),
        amountPaise: typeof paymentEntity.amount === 'number' ? paymentEntity.amount : undefined,
        currency: paymentEntity.currency ? String(paymentEntity.currency) : 'INR',
        tier,
        userId: paymentEntity.notes?.userId ? String(paymentEntity.notes.userId) : null,
        clientId: paymentEntity.notes?.clientId ? String(paymentEntity.notes.clientId) : null,
      });
    } else if (event === 'payment.failed' && paymentEntity?.order_id) {
      await markPaymentFailed({
        orderId: String(paymentEntity.order_id),
        paymentId: paymentEntity.id ? String(paymentEntity.id) : null,
      });
    } else if (event === 'refund.processed' && (refundEntity?.payment_id || paymentEntity?.order_id)) {
      await markPaymentRefunded({
        orderId: paymentEntity?.order_id ? String(paymentEntity.order_id) : null,
        paymentId: refundEntity?.payment_id ? String(refundEntity.payment_id) : null,
      });
    }

    res.status(200).json({ received: true, event: event || 'unknown' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Webhook processing failed' });
  }
}
