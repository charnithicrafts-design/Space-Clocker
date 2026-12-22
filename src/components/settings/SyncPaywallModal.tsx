import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Zap, ShieldCheck, CheckCircle2, Clock, CreditCard, Link } from 'lucide-react';
import { SoundManager } from '../../utils/SoundManager';
import { useTrackStore } from '../../store/useTrackStore';
import { syncService } from '../../services/SyncService';
import { signIn, useSession } from '../../lib/auth-client';

interface SyncPaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SyncPaywallModal: React.FC<SyncPaywallModalProps> = ({ isOpen, onClose }) => {
  const { oracleConfig, updateOracleConfig, profile, linkExistingConnection } = useTrackStore();
  const { data: session, isPending } = useSession();
  const [selectedTier, setSelectedTier] = useState<'one-time' | 'premium' | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [linkKeyInput, setLinkKeyInput] = useState('');
  const [linkError, setLinkError] = useState('');
  const [receiptRef, setReceiptRef] = useState<{ orderId: string; paymentId: string } | null>(null);

  const [isSdkLoaded, setIsSdkLoaded] = useState(false);

  // Dynamically load Razorpay Standard Checkout SDK
  useEffect(() => {
    if (!isOpen) return;

    if (typeof (window as any).Razorpay === 'function') {
      setIsSdkLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      setIsSdkLoaded(typeof (window as any).Razorpay === 'function');
    };
    script.onerror = () => {
      setIsSdkLoaded(false);
    };
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, [isOpen]);

  const resolveClientId = () =>
    session?.user?.id ||
    oracleConfig.clientId ||
    `chr-${Math.random().toString(36).substring(2, 10)}${Date.now().toString(36)}`;

  const handleCheckout = async () => {
    if (!selectedTier) return;
    setIsProcessing(true);
    setError('');

    if (typeof (window as any).Razorpay !== 'function') {
      setError('Razorpay SDK could not be loaded. Please disable your ad-blocker or Brave Shield and try again.');
      setIsProcessing(false);
      return;
    }

    const razorpayKey =
      import.meta.env.VITE_RAZORPAY_KEY_ID ||
      (import.meta.env.DEV || import.meta.env.MODE === 'test' ? 'rzp_test_TETxMjivOA8qJY' : '');

    if (!razorpayKey) {
      setError('Payment gateway is not configured for production (missing VITE_RAZORPAY_KEY_ID).');
      setIsProcessing(false);
      return;
    }

    const activeClientId = resolveClientId();
    const activeUserId = session?.user?.id || null;

    try {
      // 1. Create Order on Backend (server enforces authoritative pricing by tier)
      const orderResponse = await fetch('/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier: selectedTier,
          currency: 'INR',
          receipt: `rcpt_${Date.now()}`,
          clientId: activeClientId,
          userId: activeUserId,
        })
      });

      const text = await orderResponse.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error("Invalid response from /api/create-order:", text);
        throw new Error(`Backend API unavailable (Status ${orderResponse.status}). Are you running 'vercel dev'?`);
      }

      if (!orderResponse.ok) {
        throw new Error(data.error || 'Failed to create payment order');
      }

      const orderData = data;

      const prefill: Record<string, string> = {};
      const resolvedName = session?.user?.name || profile.name;
      if (resolvedName) prefill.name = resolvedName;
      if (session?.user?.email) prefill.email = session.user.email;

      // 2. Configure Razorpay Standard Checkout Options
      const options = {
        key: razorpayKey,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Space-Clocker',
        description: selectedTier === 'one-time' ? 'Temporal Burst Sync' : 'Quantum Uplink Sync',
        order_id: orderData.order_id,
        handler: async function (response: any) {
          setIsProcessing(true);
          try {
            // 3. Verify Payment Signature & Record Ledger Entry on Backend
            const verifyResponse = await fetch('/api/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                tier: selectedTier,
                clientId: activeClientId,
                userId: activeUserId,
              })
            });

            const vText = await verifyResponse.text();
            let verifyData;
            try {
              verifyData = JSON.parse(vText);
            } catch (e) {
              throw new Error(`Invalid verify response (Status ${verifyResponse.status}). Backend API might be down.`);
            }

            if (verifyResponse.ok && verifyData.success) {
              setReceiptRef({
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
              });
              handlePaymentSuccess(activeClientId);
            } else {
              throw new Error(verifyData.error || 'Signature verification failed');
            }
          } catch (err: any) {
            setError(err.message || 'Signature verification failed. Trajectory not updated.');
            setIsProcessing(false);
          }
        },
        prefill,
        theme: {
          color: '#7c3aed' // primary theme purple
        },
        modal: {
          ondismiss: function () {
            setIsProcessing(false);
            setError('Payment checkout cancelled.');
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      
      rzp.on('payment.failed', function (resp: any) {
        setError(resp.error.description || 'Payment transaction failed.');
        setIsProcessing(false);
      });

      rzp.open();
    } catch (err: any) {
      setError(err.message || 'Failed to initiate checkout.');
      setIsProcessing(false);
    }
  };

  const handlePaymentSuccess = (clientIdOverride?: string) => {
    const newClientId = clientIdOverride || resolveClientId();

    // Success!
    SoundManager.playSyncSuccess();
    setSuccess(true);
    setIsProcessing(false);
    
    // Authorize sync service in memory
    syncService.authorize(newClientId);
    
    if (selectedTier === 'one-time') {
      updateOracleConfig({ 
        clientId: newClientId,
        syncTier: 'one-time', 
        oneTimeSyncsAvailable: (oracleConfig.oneTimeSyncsAvailable || 0) + 1,
        syncEnabled: true 
      });
    } else {
      const expires = new Date();
      expires.setMonth(expires.getMonth() + 3);
      updateOracleConfig({
        clientId: newClientId,
        syncTier: 'premium',
        syncExpiresAt: expires.toISOString(),
        syncEnabled: true
      });
    }

    setTimeout(() => {
      setSuccess(false);
      setReceiptRef(null);
      setSelectedTier(null);
      onClose();
    }, 2000);
  };

  const handleGoogleLogin = async () => {
    setIsProcessing(true);
    setLinkError('');
    try {
      const currentUrl = new URL(window.location.href);
      currentUrl.searchParams.set('sync_auth_success', '1');
      await signIn.social({
        provider: "google",
        callbackURL: currentUrl.toString()
      });
      // The redirect will happen automatically to Google.
    } catch (err: any) {
      setLinkError(err.message || 'Failed to initialize Google Login.');
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        className="modal-backdrop z-[200] bg-surface-lowest/90 backdrop-blur-md"
        onClick={() => !isProcessing && onClose()}
      >
        <div className="modal-center-frame">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="modal-dialog max-w-2xl glass-panel border border-outline-variant relative"
          >
            <button 
              onClick={onClose}
              disabled={isProcessing}
              aria-label="Close Upgrade Modal"
              className="touch-target-compact absolute top-4 right-4 sm:top-6 sm:right-6 w-12 h-12 bg-surface-high rounded-full flex items-center justify-center hover:bg-surface-highest transition-colors z-20 disabled:opacity-30 text-on-surface cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="modal-body-scroll p-6 sm:p-8 flex flex-col">
              {!success ? (
                <>
                  <div className="text-center space-y-2 mb-6 pr-8 sm:pr-0">
                    <div className="mx-auto w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center border border-primary/30 mb-4 shadow-[0_0_30px_rgba(var(--color-primary-rgb),0.3)]">
                      <ShieldCheck size={32} className="text-primary" />
                    </div>
                    <h2 className="type-title-1 font-black text-on-surface uppercase tracking-tighter">Establish Uplink</h2>
                    <p className="text-on-surface-variant type-body max-w-md mx-auto">
                      Deploy your trajectory data to the Chronos Cloud for cross-device synchronization.
                    </p>
                  </div>

                  {!session && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      {/* Tier 1 */}
                      <button
                        onClick={() => !isProcessing && setSelectedTier('one-time')}
                        disabled={isProcessing}
                        className={`relative p-6 rounded-2xl border-2 transition-all text-left group cursor-pointer ${selectedTier === 'one-time' ? 'bg-secondary/10 border-secondary' : 'bg-surface-high border-outline-variant hover:border-secondary/50'} disabled:opacity-50`}
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div className="p-3 bg-secondary/20 rounded-xl">
                            <Zap size={24} className="text-secondary" />
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-black text-on-surface">₹10</div>
                          </div>
                        </div>
                        <h3 className="text-lg font-black text-on-surface uppercase tracking-widest mb-1">Temporal Burst</h3>
                        <p className="type-body-sm text-on-surface-variant mb-4">One-time sync deployment.</p>
                        <ul className="type-overline font-bold text-on-surface-variant space-y-2">
                          <li className="flex gap-2 items-center"><CheckCircle2 size={12} className="text-secondary shrink-0" /> Instant cloud push</li>
                          <li className="flex gap-2 items-center"><CheckCircle2 size={12} className="text-secondary shrink-0" /> Lifetime pull access</li>
                        </ul>
                      </button>

                      {/* Tier 2 */}
                      <button
                        onClick={() => !isProcessing && setSelectedTier('premium')}
                        disabled={isProcessing}
                        className={`relative p-6 rounded-2xl border-2 transition-all text-left group overflow-hidden cursor-pointer ${selectedTier === 'premium' ? 'bg-primary/10 border-primary' : 'bg-surface-high border-outline-variant hover:border-primary/50'} disabled:opacity-50`}
                      >
                        <div className="absolute top-0 right-0 bg-primary text-on-primary type-telemetry-micro font-black uppercase px-3 py-1 rounded-bl-xl z-10">Best Value</div>
                        <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-primary/10 blur-2xl rounded-full pointer-events-none" />
                        
                        <div className="flex justify-between items-start mb-4 relative z-10">
                          <div className="p-3 bg-primary/20 rounded-xl">
                            <Clock size={24} className="text-primary" />
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-black text-on-surface">₹100</div>
                          </div>
                        </div>
                        <h3 className="text-lg font-black text-on-surface uppercase tracking-widest mb-1 relative z-10">Quantum Uplink</h3>
                        <p className="type-body-sm text-on-surface-variant mb-4 relative z-10">Unlimited sync for 3 Months.</p>
                        <ul className="type-overline font-bold text-on-surface-variant space-y-2 relative z-10">
                          <li className="flex gap-2 items-center"><CheckCircle2 size={12} className="text-primary shrink-0" /> Automated continuous sync</li>
                          <li className="flex gap-2 items-center"><CheckCircle2 size={12} className="text-primary shrink-0" /> Multi-device real-time</li>
                        </ul>
                      </button>
                    </div>
                  )}

                  <div className="border-t border-outline-variant/60 pt-6 mt-2 space-y-4">
                    {isPending ? (
                      <div className="flex justify-center p-4">
                        <div className="animate-pulse flex items-center gap-3">
                          <Zap size={16} className="text-primary" />
                          <span className="type-body-sm text-primary font-black uppercase tracking-widest">Verifying Neural Signature...</span>
                        </div>
                      </div>
                    ) : !session ? (
                      <>
                        <div className="text-center">
                          <h4 className="type-body-sm font-black uppercase tracking-widest text-on-surface-variant">Already have an Account?</h4>
                          <p className="type-overline text-on-surface-variant/80 normal-case mt-1">Sign in with Google to sync your existing trajectories.</p>
                        </div>
                        <div className="flex justify-center">
                          <button
                            onClick={handleGoogleLogin}
                            disabled={isProcessing}
                            className="touch-target w-full max-w-xs min-h-[48px] flex items-center justify-center gap-3 bg-surface-high hover:bg-surface-highest border border-outline-variant text-on-surface transition-all font-bold type-body px-6 py-2 rounded-xl disabled:opacity-50 cursor-pointer"
                          >
                            <svg width="18" height="18" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/><path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/><path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/><path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"/></svg>
                            Continue with Google
                          </button>
                        </div>
                        {linkError && (
                          <p className="type-overline text-error font-bold tracking-wider text-center bg-error/5 p-2 rounded-lg border border-error/10 max-w-md mx-auto">
                            {linkError}
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="flex justify-center flex-col items-center gap-4">
                        <div className="flex items-center gap-2 bg-success/10 border border-success/30 px-4 py-2 rounded-xl w-fit">
                          <CheckCircle2 size={16} className="text-success shrink-0" />
                          <span className="type-body-sm font-bold text-success">Linked as {session.user?.email || 'User'}</span>
                        </div>
                        {!oracleConfig.syncEnabled && (
                          <button 
                            onClick={() => {
                              const newClientId = session.user?.id || oracleConfig.clientId;
                              syncService.authorize(newClientId);
                              updateOracleConfig({ 
                                clientId: newClientId,
                                syncTier: 'premium',
                                syncEnabled: true 
                              });
                              onClose();
                              SoundManager.playSyncSuccess();
                            }}
                            className="touch-target min-h-[48px] bg-primary text-on-primary font-black uppercase tracking-widest px-6 py-2 rounded-xl type-overline shadow-lg shadow-primary/20 hover:bg-primary-container transition-colors w-full max-w-xs cursor-pointer"
                          >
                            Restore Link (Activate Device)
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <AnimatePresence mode="wait">
                    {selectedTier && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }} 
                        animate={{ opacity: 1, height: 'auto' }} 
                        exit={{ opacity: 0, height: 0 }}
                        className="border-t border-outline-variant pt-6 mt-6"
                      >
                        <div className="flex flex-col gap-4 bg-surface-low p-6 rounded-2xl border border-outline-variant">
                          <div>
                            <h4 className="type-body font-black uppercase tracking-widest text-on-surface mb-1">
                              Authorize Connection
                            </h4>
                            <p className="type-body-sm text-on-surface-variant">
                              Unlock secure cloud sync using Razorpay's Standard Checkout. Supports Card, Google Pay, UPI, and Wallet.
                            </p>
                          </div>
                          
                          {error && (
                            <p className="type-overline text-error font-bold tracking-wider bg-error/5 p-2 rounded-lg border border-error/10">
                              {error}
                            </p>
                          )}

                          <button 
                            onClick={handleCheckout}
                            disabled={isProcessing}
                            className="touch-target min-h-[48px] w-full flex items-center justify-center gap-2 bg-primary text-on-primary font-black uppercase tracking-widest py-2 px-6 rounded-xl disabled:opacity-50 transition-colors shadow-lg shadow-primary/20 hover:bg-primary-container cursor-pointer"
                          >
                            <CreditCard size={18} />
                            {isProcessing ? 'Processing Transaction...' : 'Pay with Razorpay'}
                          </button>

                          <p className="text-[11px] text-center text-on-surface-variant leading-relaxed">
                            One-time payment &mdash; zero auto-renewal. Covered by our{' '}
                            <a href="/legal/refund-policy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                              7-Day Refund Policy
                            </a>
                            ,{' '}
                            <a href="/legal/terms" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                              Terms
                            </a>
                            {' '}&amp;{' '}
                            <a href="/legal/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                              Privacy Policy
                            </a>
                            .
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }} 
                  animate={{ opacity: 1, scale: 1 }} 
                  className="py-12 flex flex-col items-center text-center space-y-4"
                >
                  <div className="w-20 h-20 bg-success/20 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(var(--color-success-rgb),0.4)]">
                    <CheckCircle2 size={40} className="text-success" />
                  </div>
                  <h2 className="type-title-1 font-black uppercase tracking-widest text-on-surface mt-4">Uplink Authorized</h2>
                  <p className="type-body text-on-surface-variant max-w-sm">
                    Your neural link is now synchronized with the Chronos Network. 
                  </p>
                  {receiptRef && (
                    <div className="mt-2 px-4 py-2 rounded-xl bg-surface-high border border-outline-variant text-[11px] font-mono text-on-surface-variant space-y-0.5">
                      <div>Order: <span className="text-on-surface">{receiptRef.orderId}</span></div>
                      <div>Payment: <span className="text-on-surface">{receiptRef.paymentId}</span></div>
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </AnimatePresence>
  );
};

export default SyncPaywallModal;
