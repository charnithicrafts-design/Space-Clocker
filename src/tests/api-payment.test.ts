import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'crypto';
import createOrderHandler from '../../api/create-order';
import verifyPaymentHandler from '../../api/verify-payment';
import webhookHandler from '../../api/razorpay-webhook';
import * as Ledger from '../../api/lib/payment-ledger';

// Mock Razorpay SDK
const mockCreateOrder = vi.fn().mockImplementation((options) => {
  if (options.amount === 999999) {
    return Promise.reject(new Error('Razorpay API Error'));
  }
  return Promise.resolve({
    id: 'order_mocked_456',
    amount: options.amount,
    currency: options.currency
  });
});

vi.mock('razorpay', () => {
  return {
    default: vi.fn().mockImplementation(function () {
      return {
        orders: {
          create: mockCreateOrder
        }
      };
    })
  };
});

describe('Razorpay Serverless APIs & Payment Ledger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RAZORPAY_KEY_ID = 'rzp_test_TETxMjivOA8qJY';
    process.env.RAZORPAY_KEY_SECRET = 'vSqsT82XmmrYidO2gHpoRnK1';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_secret_123';
  });

  describe('POST /api/create-order', () => {
    it('enforces server-authoritative pricing when tier is provided (prevents client price tampering)', async () => {
      const recordSpy = vi.spyOn(Ledger, 'recordCreatedOrder').mockResolvedValueOnce(undefined);

      const req = {
        method: 'POST',
        body: {
          tier: 'premium',
          amount: 100, // tampered client amount!
          currency: 'INR',
          receipt: 'receipt_tamper_test',
          userId: 'usr_123',
          clientId: 'cli_456'
        }
      };

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
        send: vi.fn()
      };

      await createOrderHandler(req, res);

      expect(mockCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 10000, // strictly ₹100 (10000 paise)
          currency: 'INR',
          notes: expect.objectContaining({
            tier: 'premium',
            userId: 'usr_123',
            clientId: 'cli_456'
          })
        })
      );
      expect(recordSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: 'order_mocked_456',
          tier: 'premium',
          amountPaise: 10000,
          userId: 'usr_123',
          clientId: 'cli_456'
        })
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        order_id: 'order_mocked_456',
        amount: 10000,
        currency: 'INR',
        tier: 'premium'
      });
    });

    it('rejects invalid tier names with 400', async () => {
      const req = {
        method: 'POST',
        body: {
          tier: 'free-forever',
          currency: 'INR'
        }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
        send: vi.fn()
      };

      await createOrderHandler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        error: expect.stringContaining('Invalid sync tier')
      }));
    });

    it('should successfully create a Razorpay order for one-time tier', async () => {
      const req = {
        method: 'POST',
        body: {
          tier: 'one-time',
          currency: 'INR',
          receipt: 'receipt_test_1'
        }
      };

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
        send: vi.fn()
      };

      await createOrderHandler(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        order_id: 'order_mocked_456',
        amount: 1000,
        currency: 'INR',
        tier: 'one-time'
      });
    });

    it('should reject requests with amount less than 100 paise', async () => {
      const req = {
        method: 'POST',
        body: {
          amount: 50,
          currency: 'INR'
        }
      };

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
        send: vi.fn()
      };

      await createOrderHandler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        error: expect.stringContaining('at least 100 paise')
      }));
    });

    it('should reject non-POST requests', async () => {
      const req = { method: 'GET' };
      const res = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn()
      };

      await createOrderHandler(req, res);

      expect(res.status).toHaveBeenCalledWith(405);
      expect(res.send).toHaveBeenCalledWith('Method Not Allowed');
    });

    it('should handle Razorpay API errors gracefully', async () => {
      const req = {
        method: 'POST',
        body: {
          amount: 999999,
          currency: 'INR'
        }
      };

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await createOrderHandler(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ error: 'Razorpay API Error' });
    });
  });

  describe('POST /api/verify-payment', () => {
    it('should successfully verify a valid Razorpay signature and record in ledger', async () => {
      const verifySpy = vi.spyOn(Ledger, 'markPaymentVerified').mockResolvedValueOnce(undefined);
      const orderId = 'order_test_123';
      const paymentId = 'pay_test_123';
      const secret = 'vSqsT82XmmrYidO2gHpoRnK1';

      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(orderId + '|' + paymentId)
        .digest('hex');

      const req = {
        method: 'POST',
        body: {
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: expectedSignature,
          tier: 'premium',
          userId: 'usr_123'
        }
      };

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await verifyPaymentHandler(req, res);

      expect(verifySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId,
          paymentId,
          tier: 'premium',
          userId: 'usr_123'
        })
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Payment signature verified successfully'
      });
    });

    it('should reject signature mismatches with 400', async () => {
      const req = {
        method: 'POST',
        body: {
          razorpay_order_id: 'order_test_123',
          razorpay_payment_id: 'pay_test_123',
          razorpay_signature: 'invalid_signature_here'
        }
      };

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await verifyPaymentHandler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: 'Signature mismatch. Verification failed.'
      });
    });

    it('should return 400 if required parameters are missing', async () => {
      const req = {
        method: 'POST',
        body: {
          razorpay_order_id: 'order_test_123'
        }
      };

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await verifyPaymentHandler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Missing required signature verification fields'
      });
    });
  });

  describe('POST /api/razorpay-webhook', () => {
    function signWebhook(bodyObj: any, secret = 'whsec_test_secret_123') {
      const raw = JSON.stringify(bodyObj);
      const sig = crypto.createHmac('sha256', secret).update(raw).digest('hex');
      return { raw, sig };
    }

    it('marks payment captured on payment.captured webhook event', async () => {
      const captureSpy = vi.spyOn(Ledger, 'markPaymentCaptured').mockResolvedValueOnce(undefined);
      const payload = {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_hook_1',
              order_id: 'order_hook_1',
              amount: 10000,
              currency: 'INR',
              notes: { tier: 'premium', userId: 'usr_99', clientId: 'cli_99' }
            }
          }
        }
      };
      const { raw, sig } = signWebhook(payload);

      const req = {
        method: 'POST',
        headers: { 'x-razorpay-signature': sig },
        rawBody: raw
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), send: vi.fn() };

      await webhookHandler(req, res);

      expect(captureSpy).toHaveBeenCalledWith({
        orderId: 'order_hook_1',
        paymentId: 'pay_hook_1',
        amountPaise: 10000,
        currency: 'INR',
        tier: 'premium',
        userId: 'usr_99',
        clientId: 'cli_99'
      });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ received: true, event: 'payment.captured' });
    });

    it('marks payment failed on payment.failed webhook event', async () => {
      const failSpy = vi.spyOn(Ledger, 'markPaymentFailed').mockResolvedValueOnce(undefined);
      const payload = {
        event: 'payment.failed',
        payload: {
          payment: {
            entity: {
              id: 'pay_fail_1',
              order_id: 'order_fail_1'
            }
          }
        }
      };
      const { raw, sig } = signWebhook(payload);

      const req = {
        method: 'POST',
        headers: { 'x-razorpay-signature': sig },
        rawBody: raw
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await webhookHandler(req, res);

      expect(failSpy).toHaveBeenCalledWith({
        orderId: 'order_fail_1',
        paymentId: 'pay_fail_1'
      });
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('marks payment refunded on refund.processed webhook event', async () => {
      const refundSpy = vi.spyOn(Ledger, 'markPaymentRefunded').mockResolvedValueOnce(undefined);
      const payload = {
        event: 'refund.processed',
        payload: {
          refund: {
            entity: {
              id: 'rfnd_1',
              payment_id: 'pay_ref_1'
            }
          }
        }
      };
      const { raw, sig } = signWebhook(payload);

      const req = {
        method: 'POST',
        headers: { 'x-razorpay-signature': sig },
        rawBody: raw
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await webhookHandler(req, res);

      expect(refundSpy).toHaveBeenCalledWith({
        orderId: null,
        paymentId: 'pay_ref_1'
      });
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('rejects invalid webhook signatures with 400', async () => {
      const req = {
        method: 'POST',
        headers: { 'x-razorpay-signature': 'tampered_sig' },
        rawBody: JSON.stringify({ event: 'payment.captured' })
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await webhookHandler(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: 'Webhook signature mismatch'
      });
    });
  });

  describe('Ledger DB Transitions (Mocked Drizzle DB)', () => {
    it('markPaymentVerified updates existing payment row and grants user.premiumTier', async () => {
      const whereUpdateMock = vi.fn().mockResolvedValue(undefined);
      const setMock = vi.fn().mockReturnValue({ where: whereUpdateMock });
      const updateMock = vi.fn().mockReturnValue({ set: setMock });

      const whereSelectMock = vi.fn().mockResolvedValue([
        { id: 'order_1', tier: 'premium', userId: 'usr_1', status: 'created', expiresAt: null }
      ]);
      const fromMock = vi.fn().mockReturnValue({ where: whereSelectMock });
      const selectMock = vi.fn().mockReturnValue({ from: fromMock });

      const mockDb = { select: selectMock, update: updateMock };

      await Ledger.markPaymentVerified(
        { orderId: 'order_1', paymentId: 'pay_1', tier: 'premium', userId: 'usr_1' },
        mockDb
      );

      expect(updateMock).toHaveBeenCalledTimes(2); // payments + user
      expect(setMock).toHaveBeenCalledWith(
        expect.objectContaining({
          paymentId: 'pay_1',
          status: 'verified'
        })
      );
      expect(setMock).toHaveBeenCalledWith(
        expect.objectContaining({
          premiumTier: true
        })
      );
    });

    it('markPaymentRefunded revokes user.premiumTier when no other active payment exists', async () => {
      const whereUpdateMock = vi.fn().mockResolvedValue(undefined);
      const setMock = vi.fn().mockReturnValue({ where: whereUpdateMock });
      const updateMock = vi.fn().mockReturnValue({ set: setMock });

      const whereSelectMock = vi
        .fn()
        .mockResolvedValueOnce([{ id: 'order_1', userId: 'usr_1', status: 'captured' }])
        .mockResolvedValueOnce([]); // no other active payments
      const fromMock = vi.fn().mockReturnValue({ where: whereSelectMock });
      const selectMock = vi.fn().mockReturnValue({ from: fromMock });

      const mockDb = { select: selectMock, update: updateMock };

      await Ledger.markPaymentRefunded({ paymentId: 'pay_1' }, mockDb);

      expect(setMock).toHaveBeenCalledWith(expect.objectContaining({ status: 'refunded' }));
      expect(setMock).toHaveBeenCalledWith(expect.objectContaining({ premiumTier: false }));
    });
  });
});
