import Razorpay from 'razorpay';
import { recordCreatedOrder, resolveOrderPricing } from './lib/payment-ledger.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).send('Method Not Allowed');
    return;
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    res.status(401).json({ error: 'Razorpay API credentials not configured on the server' });
    return;
  }

  const { tier, amount, currency, receipt, userId, clientId } = req.body || {};

  let pricing;
  try {
    pricing = resolveOrderPricing({ tier, amount });
  } catch (validationErr: any) {
    res.status(400).json({ error: validationErr.message || 'Invalid order pricing parameters' });
    return;
  }

  try {
    const instance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const notes: Record<string, string> = {
      tier: pricing.tier,
    };
    if (clientId) notes.clientId = String(clientId);
    if (userId) notes.userId = String(userId);

    const options = {
      amount: pricing.amountPaise,
      currency: currency || pricing.currency,
      receipt: receipt || `receipt_${Date.now()}`,
      notes,
    };

    const order = await instance.orders.create(options);

    await recordCreatedOrder({
      orderId: order.id,
      tier: pricing.tier,
      amountPaise: Number(order.amount),
      currency: String(order.currency || pricing.currency),
      userId: userId ? String(userId) : null,
      clientId: clientId ? String(clientId) : null,
    });

    res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      tier: pricing.tier,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to create order' });
  }
}
