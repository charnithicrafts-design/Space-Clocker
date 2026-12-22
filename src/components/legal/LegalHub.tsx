import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  FileText,
  RefreshCcw,
  Lock,
  ArrowLeft,
  Mail,
  MapPin,
  CheckCircle2,
  HeartHandshake
} from 'lucide-react';
import { SoundManager } from '../../utils/SoundManager';

export type LegalTab = 'refund-policy' | 'terms' | 'privacy';

const TABS: { id: LegalTab; label: string; path: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { id: 'refund-policy', label: 'Refund & Cancellation', path: '/legal/refund-policy', icon: RefreshCcw },
  { id: 'terms', label: 'Terms of Service', path: '/legal/terms', icon: FileText },
  { id: 'privacy', label: 'Privacy Policy', path: '/legal/privacy', icon: Lock }
];

function resolveActiveTab(pathname: string): LegalTab {
  if (pathname.includes('/terms')) return 'terms';
  if (pathname.includes('/privacy')) return 'privacy';
  return 'refund-policy';
}

const LegalHub: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const activeTab = resolveActiveTab(pathname);

  return (
    <div className="min-h-dvh bg-[#06080F] text-white font-sans relative overflow-x-hidden">
      {/* Subtle Ambient Background */}
      <div className="fixed top-[-15%] left-[-10%] w-[45%] h-[45%] bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="fixed bottom-[-15%] right-[-10%] w-[45%] h-[45%] bg-secondary/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 relative z-10 space-y-10">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              SoundManager.playPop();
              navigate('/about');
            }}
            className="touch-target-compact inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold uppercase tracking-widest text-white/80 hover:text-white transition-all cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to Home</span>
          </button>
          <span className="text-[11px] font-mono uppercase tracking-widest text-white/40">
            Last Updated: December 2026
          </span>
        </div>

        {/* Hero Heading */}
        <header className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-primary text-xs font-bold uppercase tracking-widest">
            <ShieldCheck size={14} /> Trust, Legal & Policies
          </div>
          <h1 className="text-3xl sm:text-5xl font-display font-black tracking-tight text-white">
            Transparent by Design.
          </h1>
          <p className="text-white/65 text-sm sm:text-base max-w-2xl leading-relaxed font-light">
            No hidden clauses, no surprise subscriptions, and no selling your personal goals. Everything below is written in plain human language first, followed by our formal terms for Charnithi &amp; Space-Clocker.
          </p>
        </header>

        {/* Tab Navigation */}
        <nav aria-label="Legal sections" className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-surface-lowest/80 border border-white/10">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <Link
                key={tab.id}
                to={tab.path}
                onClick={() => SoundManager.playPop()}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all no-underline ${
                  isActive
                    ? 'bg-primary text-on-primary shadow-[0_0_18px_rgba(0,242,255,0.25)]'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Active Policy Content */}
        <motion.main
          key={activeTab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="glass-panel border border-white/10 rounded-3xl p-6 sm:p-10 space-y-8"
        >
          {activeTab === 'refund-policy' && (
            <div className="space-y-8">
              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl font-display font-black text-white">
                  Refund &amp; Cancellation Policy
                </h2>
                <p className="text-sm text-white/60">
                  Applies to optional cloud sync upgrades purchased on Space-Clocker via Razorpay (INR).
                </p>
              </div>

              {/* Plain-English Promise Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-surface-lowest/70 border border-primary/25 space-y-2">
                  <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
                    <CheckCircle2 size={15} /> No Auto-Renewal
                  </div>
                  <p className="text-xs text-white/75 leading-relaxed">
                    Both <strong>Temporal Burst (₹10)</strong> and <strong>Quantum Uplink (₹100 / 3 months)</strong> are strictly one-time charges. We never auto-debit your card or UPI later.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-surface-lowest/70 border border-secondary/25 space-y-2">
                  <div className="flex items-center gap-2 text-secondary text-xs font-bold uppercase tracking-wider">
                    <HeartHandshake size={15} /> 7-Day Refund Promise
                  </div>
                  <p className="text-xs text-white/75 leading-relaxed">
                    For <strong>Quantum Uplink (₹100)</strong>, request a full refund within <strong>7 days</strong> of purchase if cloud sync doesn&apos;t work smoothly or isn&apos;t right for you.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-surface-lowest/70 border border-success/25 space-y-2">
                  <div className="flex items-center gap-2 text-success text-xs font-bold uppercase tracking-wider">
                    <ShieldCheck size={15} /> Duplicate Protection
                  </div>
                  <p className="text-xs text-white/75 leading-relaxed">
                    Any accidental double debit or UPI/network drop-off where sync was not provisioned is refunded <strong>100%</strong> across both tiers (₹10 &amp; ₹100).
                  </p>
                </div>
              </div>

              <div className="space-y-5 text-sm text-white/75 leading-relaxed">
                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">1. Temporal Burst (₹10 One-Time Sync)</h3>
                  <p>
                    Temporal Burst provides a single instant cloud push with lifetime pull access. Once successfully executed, it is generally non-refundable. However, if you experience a duplicate charge or a technical failure preventing your cloud sync from completing, we will issue a full refund of ₹10.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">2. Quantum Uplink (₹100 / 3-Month Pass)</h3>
                  <p>
                    Quantum Uplink unlocks unlimited multi-device Y.js CRDT cloud sync for 3 months from the date of purchase. You may request a full refund within <strong>7 calendar days</strong> of payment if you are dissatisfied or encounter an unresolved technical issue. Because it is a one-time pass, there is no recurring subscription to cancel.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">3. Processing Timeline &amp; Method</h3>
                  <p>
                    Approved refunds are initiated via Razorpay to your original payment method (UPI, card, wallet, or netbanking) within <strong>2 business days</strong> and typically reflect within <strong>5–7 business days</strong> depending on your bank.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">4. How to Request a Refund</h3>
                  <p>
                    Email us at <a href="mailto:support@spaceclocker.com" className="text-primary hover:underline">support@spaceclocker.com</a> with your <strong>Razorpay Order ID</strong> (e.g., <code>order_...</code>) or <strong>Payment ID</strong> (e.g., <code>pay_...</code>) shown on your confirmation screen. We review every request personally.
                  </p>
                </section>
              </div>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-8">
              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl font-display font-black text-white">
                  Terms of Service
                </h2>
                <p className="text-sm text-white/60">
                  Clear ground rules for using Space-Clocker, operated by Charnithi.
                </p>
              </div>

              <div className="space-y-5 text-sm text-white/75 leading-relaxed">
                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">1. Service Description</h3>
                  <p>
                    Space-Clocker is a local-first productivity and goal-planning web application (PWA). Its core features—including task planning, ambitions, milestones, skills matrix, People/Original Mode, and visual themes—are free to use offline inside your browser without creating an account.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">2. Optional Paid Cloud Sync &amp; Pricing</h3>
                  <p>
                    Optional cross-device synchronization is offered in Indian Rupees (INR): <strong>Temporal Burst (₹10)</strong> and <strong>Quantum Uplink (₹100 for 3 months)</strong>. Payments are processed securely through Razorpay. Displayed prices include any applicable gateway fees; Space-Clocker absorbs standard payment processing charges so you pay the exact listed price.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">3. Local-First Data Responsibility</h3>
                  <p>
                    Because your primary database lives locally inside your browser (OPFS / PGlite), clearing your browser storage without enabling cloud sync or exporting a JSON backup will permanently erase local data. We encourage periodic JSON exports or optional cloud sync for backup safety.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">4. Acceptable Use &amp; Intellectual Property</h3>
                  <p>
                    You agree not to abuse our sync/auth APIs, attempt unauthorized access to other users&apos; sync blobs, or reverse-engineer payment verification. Space-Clocker&apos;s branding, visual assets, and proprietary code remain the property of Charnithi.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">5. Limitation of Liability &amp; Governing Law</h3>
                  <p>
                    Space-Clocker is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability. To the maximum extent permitted by law, Charnithi&apos;s aggregate liability for any claim relating to paid cloud sync is limited to the amount paid by you in the preceding 3 months. These terms are governed by the laws of India, with jurisdiction in Tiruchirappalli, Tamil Nadu.
                  </p>
                </section>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-8">
              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl font-display font-black text-white">
                  Privacy Policy
                </h2>
                <p className="text-sm text-white/60">
                  Privacy by physics: your personal goals stay on your device unless you opt in to cloud sync.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-surface-lowest/70 border border-primary/25 space-y-2">
                <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
                  <Lock size={15} /> Zero Data Selling &bull; Local-First Core
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  We do not sell, rent, or monetize your tasks, reflections, habits, or ambitions. If you never enable cloud sync, your productivity data never leaves your browser.
                </p>
              </div>

              <div className="space-y-5 text-sm text-white/75 leading-relaxed">
                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">1. Data Stored Locally</h3>
                  <p>
                    Your tasks, ambitions, milestones, reflections, skills, and preferences are stored locally in your browser via PGlite (PostgreSQL in WebAssembly). You can export or purge all local data anytime inside <strong>Settings</strong>.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">2. Optional Account &amp; Cloud Sync</h3>
                  <p>
                    If you sign in with Google (via Better Auth) to restore a link across devices, we store your basic profile identifiers (name, email, avatar) in our Postgres database solely to authenticate you and link your payment entitlement. When cloud sync is enabled, your merged Y.js CRDT state is stored in private cloud object storage (Vercel Blob) scoped to your unique client ID.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">3. Payment Processing (Razorpay)</h3>
                  <p>
                    All payments are handled directly by <strong>Razorpay</strong>. Space-Clocker never sees, receives, or stores your card numbers, CVV, bank credentials, or UPI PIN. We only record the Razorpay Order ID, Payment ID, selected tier, amount, and verification status for accounting and refund support.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-base font-bold text-white">4. Data Deletion &amp; Contact</h3>
                  <p>
                    To request deletion of your synced cloud blob or account record, email <a href="mailto:support@spaceclocker.com" className="text-primary hover:underline">support@spaceclocker.com</a> from your registered email or include your sync client ID. We complete deletion requests within 7 business days.
                  </p>
                </section>
              </div>
            </div>
          )}
        </motion.main>

        {/* Contact Footer Card */}
        <footer className="glass-panel border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/65">
          <div className="space-y-1">
            <div className="font-bold text-white uppercase tracking-wider">Charnithi &mdash; Space-Clocker</div>
            <div className="flex items-center gap-1.5">
              <MapPin size={13} className="text-primary shrink-0" />
              <span>Tiruchirappalli (Trichy), Tamil Nadu, India</span>
            </div>
          </div>
          <a
            href="mailto:support@spaceclocker.com"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-primary font-bold no-underline transition-colors"
          >
            <Mail size={14} />
            <span>support@spaceclocker.com</span>
          </a>
        </footer>
      </div>
    </div>
  );
};

export default LegalHub;
