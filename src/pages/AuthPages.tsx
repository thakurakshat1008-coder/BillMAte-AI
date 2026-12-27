import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ScrollWordReveal, Tilt3DCard } from '../components/MotionEffects';
import { Ambient3DBackdrop } from '../components/Ambient3DBackdrop';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function formatAuthError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F9FC] dark:bg-[#0B1220] overflow-x-clip">
      <div className="hidden lg:flex lg:w-[44%] relative overflow-hidden bg-[#0B1829] text-white p-10 xl:p-12 flex-col justify-between">
        <Ambient3DBackdrop variant="dark" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#12A878]/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[#3B82F6]/16 blur-3xl"
        />

        <Link to="/" className="relative z-10 w-fit">
          <BrandLogo size={34} inverted />
        </Link>

        <div className="relative z-10 space-y-6">
          <div className="space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#67E8F9]">
              BillMate AI Workspace
            </p>
            <ScrollWordReveal
              as="h2"
              immediate
              staggerMs={55}
              text="Invoices. Payments. Business under control."
              highlightWords={['control.']}
              highlightClassName="text-[#34D399]"
              className="text-3xl xl:text-4xl font-extrabold tracking-[-0.03em] leading-[1.1]"
            />
            <p className="text-slate-300 text-sm leading-relaxed max-w-md">
              Create unlimited GST-ready invoices with exact decimal math, scan bills into structured drafts, reconcile payments, and stay ahead of overdue dues.
            </p>
          </div>

          {/* Floating 3D glass invoice preview (illustrative) */}
          <div style={{ perspective: '1000px' }} className="pt-1">
            <div
              className="animate-float-slow max-w-xs rounded-2xl border border-cyan-300/25 bg-white/[0.07] backdrop-blur-md p-4 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.55)]"
              style={{ transform: 'rotateY(6deg) rotateX(4deg)' }}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-200/80">
                  Illustrative Preview
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#12A878]/25 border border-[#34D399]/35 px-2 py-0.5 text-[10px] font-bold text-[#6EE7B7]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                  PAID
                </span>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[11px] text-slate-300">INV-2026-0412</p>
                  <p className="font-[JetBrains_Mono] text-2xl font-bold tracking-[-0.03em] text-white tabular-nums mt-0.5">
                    ₹18,400
                  </p>
                </div>
                <span className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-semibold text-cyan-100">
                  GST 18%
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
                <span>CGST ₹1,403 · SGST ₹1,403</span>
                <span className="text-[#67E8F9] font-medium">UPI Verified</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-300">
            {[
              'No credit card required',
              'Supabase PostgreSQL & RLS ready',
              'Instant PDF, CSV & JSON exports',
            ].map((item) => (
              <p key={item} className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                <span>{item}</span>
              </p>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Powered by your own Supabase database with Row Level Security (uses private browser storage until keys are added).
        </p>
      </div>

      <div className="relative flex-1 flex items-center justify-center p-5 sm:p-10 bg-subtle-grid hero-ambient-glow overflow-hidden">
        <div className="relative z-10 w-full max-w-md animate-page-in-3d">
          <div className="lg:hidden mb-7">
            <Link to="/">
              <BrandLogo size={32} />
            </Link>
          </div>
          <h1 className="text-2xl sm:text-[1.7rem] font-extrabold font-[Manrope] tracking-[-0.02em] text-[#14243A] dark:text-white mb-1.5">
            {title}
          </h1>
          <p className="text-sm text-[#718096] dark:text-slate-400 mb-6">{subtitle}</p>
          <Tilt3DCard maxTilt={2.5} glare={false}>
            {children}
          </Tilt3DCard>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { signInEmail } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    setLoading(true);
    try {
      await signInEmail(email, password);
      navigate('/app/dashboard');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Sign in to BillMate AI" subtitle="Access your business workspace, invoices, and payment ledger.">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6">

        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#E45858]/40 bg-[#E45858]/5 p-3 text-xs text-[#C53030] dark:text-[#FCA5A5]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-[#172437] dark:text-slate-200 mb-1.5">
              Work email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.in"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm text-[#172437] dark:text-white focus:border-[#12A878]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-xs font-semibold text-[#172437] dark:text-slate-200">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs font-medium text-[#12A878] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm text-[#172437] dark:text-white focus:border-[#12A878]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn-sheen w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] transition-colors disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Sign in
          </button>
        </form>
      </div>
      <p className="mt-5 text-center text-sm text-[#718096] dark:text-slate-400">
        New to BillMate AI?{' '}
        <Link to="/signup" className="font-semibold text-[#12A878] hover:underline">
          Create a free account
        </Link>
      </p>
    </AuthShell>
  );
}

export function SignupPage() {
  const { signUpEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !email.trim() || password.length < 6) {
      setError('Enter your name, valid email, and a password of at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      await signUpEmail(name, email, password);
      showToast('Account created', 'Let’s configure your business workspace.', 'success');
      navigate('/onboarding');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Create your free account" subtitle="Supabase-ready workspace with full ownership of your data.">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 shadow-sm">

        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#E45858]/40 bg-[#E45858]/5 p-3 text-xs text-[#C53030] dark:text-[#FCA5A5]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="signup-name" className="block text-xs font-semibold text-[#172437] dark:text-slate-200 mb-1.5">
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm text-[#172437] dark:text-white focus:border-[#12A878]"
            />
          </div>
          <div>
            <label htmlFor="signup-email" className="block text-xs font-semibold text-[#172437] dark:text-slate-200 mb-1.5">
              Work email
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.in"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm text-[#172437] dark:text-white focus:border-[#12A878]"
            />
          </div>
          <div>
            <label htmlFor="signup-password" className="block text-xs font-semibold text-[#172437] dark:text-slate-200 mb-1.5">
              Password (min 6 characters)
            </label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm text-[#172437] dark:text-white focus:border-[#12A878]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn-sheen w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] transition-colors disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Create free account
          </button>
        </form>
      </div>
      <p className="mt-5 text-center text-sm text-[#718096] dark:text-slate-400">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[#12A878] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Enter the email address linked to your account.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(email);
      setSent(true);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="We will send a password recovery link to your registered email.">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6">
        {sent ? (
          <div className="text-center py-4">
            <CheckCircle2 className="w-10 h-10 text-[#12A878] mx-auto mb-3" />
            <h2 className="text-base font-bold text-[#14243A] dark:text-white mb-1">Reset email sent</h2>
            <p className="text-sm text-[#718096] dark:text-slate-400 mb-5">
              Check your inbox at <span className="font-medium text-[#172437] dark:text-white">{email}</span> for reset instructions.
            </p>
            <Link to="/login" className="text-sm font-semibold text-[#12A878] hover:underline">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-[#E45858]/40 bg-[#E45858]/5 p-3 text-xs text-[#C53030] dark:text-[#FCA5A5]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-[#172437] dark:text-slate-200 mb-1.5">
                Registered email
              </label>
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.in"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm text-[#172437] dark:text-white focus:border-[#12A878]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-sheen w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Send reset link
            </button>
            <div className="text-center pt-1">
              <Link to="/login" className="text-xs font-medium text-[#718096] hover:text-[#14243A] dark:hover:text-white">
                Back to sign in
              </Link>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
