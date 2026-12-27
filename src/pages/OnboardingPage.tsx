import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Upload, Loader2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { createOrSaveBusinessDraft } from '../services/storageService';
import { BUSINESS_TYPES, INDIAN_STATES } from '../utils/formatters';
import { isValidEmail, isValidGstin } from '../utils/validation';
import type { CurrencyCode } from '../types/models';

const TOTAL_STEPS = 9;

const STEP_LABELS = [
  'Business name',
  'Owner name',
  'Business email',
  'Phone number',
  'Business type',
  'GSTIN (optional)',
  'Business address',
  'Currency',
  'Business logo',
];

export function OnboardingPage() {
  const { user, business, refreshWorkspace } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [bizId, setBizId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [businessIdea, setBusinessIdea] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [state, setState] = useState('Maharashtra');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (business) {
      setBizId(business.id);
      setName(business.name || '');
      setOwnerName(business.ownerName || user?.displayName || '');
      setEmail(business.email || user?.email || '');
      setPhone(business.phone || '');
      setBusinessType(business.businessType || BUSINESS_TYPES[0]);
      setBusinessIdea(business.businessIdea || '');
      setGstin(business.gstin || '');
      setAddress(business.address || '');
      setState(business.state || 'Maharashtra');
      setCurrency(business.currency || 'INR');
      setLogoDataUrl(business.logoDataUrl || '');
      if (business.onboardingStep && business.onboardingStep >= 1 && business.onboardingStep <= TOTAL_STEPS) {
        setStep(business.onboardingStep);
      }
    } else if (user) {
      setOwnerName((prev) => prev || user.displayName || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [business, user]);

  const validateStep = (s: number): string | null => {
    if (s === 1 && !name.trim()) return 'Please enter your business name.';
    if (s === 2 && !ownerName.trim()) return 'Please enter the owner name.';
    if (s === 3 && !isValidEmail(email)) return 'Please enter a valid business email address.';
    if (s === 4 && phone.trim().length < 7) return 'Please enter a valid phone number.';
    if (s === 6 && gstin.trim() && !isValidGstin(gstin)) {
      return 'GSTIN format should be 15 alphanumeric characters (e.g., 27AABCU9603R1ZM), or leave blank.';
    }
    return null;
  };

  const persistProgress = async (nextStep: number, completed = false) => {
    if (!user) return;
    setSaving(true);
    try {
      const saved = await createOrSaveBusinessDraft(
        user.uid,
        user.email || '',
        user.displayName || ownerName || 'Owner',
        {
          id: bizId,
          name: name.trim() || 'My Business',
          ownerName: ownerName.trim() || user.displayName || '',
          email: email.trim() || user.email || '',
          phone: phone.trim(),
          businessType,
          businessIdea: businessIdea.trim(),
          gstin: gstin.trim().toUpperCase(),
          address: address.trim(),
          state,
          currency,
          logoDataUrl,
          onboardingStep: nextStep,
          onboardingCompleted: completed,
        }
      );
      setBizId(saved.id);
      await refreshWorkspace();
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError('');
    try {
      if (step < TOTAL_STEPS) {
        const next = step + 1;
        await persistProgress(next, false);
        setStep(next);
      } else {
        await persistProgress(TOTAL_STEPS, true);
        showToast('Workspace ready', 'Welcome to BillMate AI.', 'success');
        navigate('/app/dashboard');
      }
    } catch {
      setError('Could not save progress. Please ensure you are signed in and try again.');
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 180 * 1024) {
      setError('Logo must be an image file under 180 KB.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B1220] flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-6 h-16 flex items-center justify-between">
        <BrandLogo size={30} />
        <button
          type="button"
          onClick={() => navigate('/app/dashboard')}
          className="text-xs font-medium text-[#718096] hover:text-[#14243A] dark:hover:text-white"
        >
          Save & continue later
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 sm:p-8">
          <div className="flex items-center justify-between text-xs text-[#718096] dark:text-slate-400 mb-2">
            <span>Step {step} of {TOTAL_STEPS}</span>
            <span>{STEP_LABELS[step - 1]}</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-8">
            <div
              className="h-full bg-[#12A878] transition-all duration-200"
              style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
            />
          </div>

          {step === 1 && (
            <div>
              <h1 className="text-2xl font-bold text-[#14243A] dark:text-white mb-2">What is your business name?</h1>
              <p className="text-sm text-[#718096] dark:text-slate-400 mb-5">This appears at the top of every invoice and PDF receipt.</p>
              <label htmlFor="ob-bizname" className="sr-only">Business name</label>
              <input
                id="ob-bizname"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Horizon Digital Solutions"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-3 text-sm text-[#172437] dark:text-white"
              />
            </div>
          )}

          {step === 2 && (
            <div>
              <h1 className="text-2xl font-bold text-[#14243A] dark:text-white mb-2">Who owns this business?</h1>
              <p className="text-sm text-[#718096] dark:text-slate-400 mb-5">Used for workspace ownership and signature blocks.</p>
              <label htmlFor="ob-owner" className="sr-only">Owner name</label>
              <input
                id="ob-owner"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g., Priya Nair"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-3 text-sm text-[#172437] dark:text-white"
              />
            </div>
          )}

          {step === 3 && (
            <div>
              <h1 className="text-2xl font-bold text-[#14243A] dark:text-white mb-2">Business email address</h1>
              <p className="text-sm text-[#718096] dark:text-slate-400 mb-5">Customers will see this on invoices and payment reminders.</p>
              <label htmlFor="ob-email" className="sr-only">Business email</label>
              <input
                id="ob-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="billing@yourbusiness.in"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-3 text-sm text-[#172437] dark:text-white"
              />
            </div>
          )}

          {step === 4 && (
            <div>
              <h1 className="text-2xl font-bold text-[#14243A] dark:text-white mb-2">Phone number</h1>
              <p className="text-sm text-[#718096] dark:text-slate-400 mb-5">Include country code if you serve international clients.</p>
              <label htmlFor="ob-phone" className="sr-only">Phone number</label>
              <input
                id="ob-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-3 text-sm text-[#172437] dark:text-white"
              />
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-[#14243A] dark:text-white mb-2">Your business type & company idea</h1>
                <p className="text-sm text-[#718096] dark:text-slate-400">Pick a category or write your own, and describe what your company builds or sells.</p>
              </div>
              <div>
                <label htmlFor="ob-type" className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-200">Business type</label>
                <input
                  id="ob-type"
                  list="ob-type-options"
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  placeholder="Enter your business category"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-3 text-sm text-[#172437] dark:text-white"
                />
                <datalist id="ob-type-options">
                  {BUSINESS_TYPES.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="ob-idea" className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-200">Company idea / description (optional)</label>
                <textarea
                  id="ob-idea"
                  rows={3}
                  maxLength={500}
                  value={businessIdea}
                  onChange={(e) => setBusinessIdea(e.target.value)}
                  placeholder="Briefly describe your company idea, products, or services..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-2.5 text-sm text-[#172437] dark:text-white"
                />
              </div>
            </div>
          )}

          {step === 6 && (
            <div>
              <h1 className="text-2xl font-bold text-[#14243A] dark:text-white mb-2">GSTIN (optional)</h1>
              <p className="text-sm text-[#718096] dark:text-slate-400 mb-5">Skip this if your business is not GST-registered yet.</p>
              <label htmlFor="ob-gstin" className="sr-only">GSTIN</label>
              <input
                id="ob-gstin"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                maxLength={15}
                placeholder="27AABCU9603R1ZM"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-3 font-mono text-sm text-[#172437] dark:text-white uppercase"
              />
            </div>
          )}

          {step === 7 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-[#14243A] dark:text-white mb-2">Business address</h1>
                <p className="text-sm text-[#718096] dark:text-slate-400 mb-4">Your state determines intra-state CGST/SGST vs inter-state IGST defaults.</p>
              </div>
              <div>
                <label htmlFor="ob-addr" className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-200">Street address</label>
                <textarea
                  id="ob-addr"
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Unit 402, Trade Centre, Bandra Kurla Complex, Mumbai"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-2.5 text-sm text-[#172437] dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="ob-state" className="block text-xs font-semibold mb-1.5 text-[#172437] dark:text-slate-200">State</label>
                <select
                  id="ob-state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-2.5 text-sm text-[#172437] dark:text-white"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {step === 8 && (
            <div>
              <h1 className="text-2xl font-bold text-[#14243A] dark:text-white mb-2">Default currency</h1>
              <p className="text-sm text-[#718096] dark:text-slate-400 mb-5">INR is selected by default for Indian billing and GST formatting.</p>
              <div className="grid grid-cols-2 gap-3">
                {(['INR', 'USD', 'EUR', 'GBP'] as CurrencyCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    className={`rounded-xl border px-4 py-3.5 text-left transition-colors ${
                      currency === code
                        ? 'border-[#12A878] bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#14243A] dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    <p className="font-bold text-sm">{code}</p>
                    <p className="text-xs text-[#718096] dark:text-slate-400">
                      {code === 'INR' ? 'Indian Rupee (₹)' : code === 'USD' ? 'US Dollar ($)' : code === 'EUR' ? 'Euro (€)' : 'British Pound (£)'}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 9 && (
            <div>
              <h1 className="text-2xl font-bold text-[#14243A] dark:text-white mb-2">Business logo (optional)</h1>
              <p className="text-sm text-[#718096] dark:text-slate-400 mb-5">Upload a small PNG or JPG (max 180 KB) to appear on your invoice PDFs.</p>
              <div className="flex items-center gap-4">
                {logoDataUrl ? (
                  <img src={logoDataUrl} alt="Uploaded business logo" className="h-16 w-16 rounded-xl object-contain border border-slate-200 dark:border-slate-700 bg-white p-1" />
                ) : (
                  <div className="h-16 w-16 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400">
                    <Upload className="w-5 h-5" />
                  </div>
                )}
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-[#172437] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Choose image
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="sr-only" />
                </label>
                {logoDataUrl && (
                  <button type="button" onClick={() => setLogoDataUrl('')} className="text-xs text-[#E45858] hover:underline">
                    Remove
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 text-xs font-medium text-[#C53030] dark:text-[#FCA5A5]">
              {error}
            </p>
          )}

          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <button
              type="button"
              disabled={step === 1 || saving}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {step === TOTAL_STEPS ? (
                <>
                  Finish setup
                  <Check className="w-4 h-4" />
                </>
              ) : (
                <>
                  Save & continue
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
