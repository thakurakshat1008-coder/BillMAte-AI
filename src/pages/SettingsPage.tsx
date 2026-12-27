import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Building2,
  FileText,
  Bell,
  Shield,
  Download,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
  LifeBuoy,
  Palette,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme, type ThemePreference, type UiDensity } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { deleteLocalAccount } from '../services/localAuthService';
import {
  createSupportTicket,
  deleteUserProfile,
  exportWorkspaceDataJson,
  listSupportTickets,
  updateBusinessSettings,
} from '../services/storageService';
import type { CurrencyCode, InvoiceTemplateId, SupportTicket } from '../types/models';
import { BUSINESS_TYPES, INDIAN_STATES, formatDateShort } from '../utils/formatters';
import { isValidEmail, isValidGstin } from '../utils/validation';
import { ConfirmDialog } from '../components/UiPrimitives';
import { AppShell } from '../components/AppShell';

type TabKey = 'profile' | 'invoice' | 'appearance' | 'notifications' | 'security';

export function SettingsPage() {
  const { business, user, usingSupabase, refreshWorkspace, logout } = useAuth();
  const { theme, setTheme, density, setDensity } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as TabKey) || 'profile';
  const [activeTab, setActiveTab] = useState<TabKey>(
    ['profile', 'invoice', 'appearance', 'notifications', 'security'].includes(initialTab) ? initialTab : 'profile'
  );

  // Business profile state
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [state, setState] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [logoDataUrl, setLogoDataUrl] = useState('');

  // Invoice settings state
  const [invoicePrefix, setInvoicePrefix] = useState('BM');
  const [nextInvoiceSeq, setNextInvoiceSeq] = useState(1);
  const [invoiceColor, setInvoiceColor] = useState('#14243A');
  const [invoiceTemplate, setInvoiceTemplate] = useState<InvoiceTemplateId>('modern');
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);
  const [invoiceFooter, setInvoiceFooter] = useState('Thank you for your business.');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [upiId, setUpiId] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');

  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Notifications status
  const [notifStatus, setNotifStatus] = useState<{ email: boolean; whatsapp: boolean } | null>(null);

  // Support tickets
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Account delete dialog
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    const param = searchParams.get('tab') as TabKey | null;
    if (param && ['profile', 'invoice', 'appearance', 'notifications', 'security'].includes(param)) {
      setActiveTab(param);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!business) return;
    setName(business.name || '');
    setOwnerName(business.ownerName || '');
    setEmail(business.email || '');
    setPhone(business.phone || '');
    setBusinessType(business.businessType || BUSINESS_TYPES[0]);
    setGstin(business.gstin || '');
    setAddress(business.address || '');
    setState(business.state || '');
    setCurrency(business.currency || 'INR');
    setLogoDataUrl(business.logoDataUrl || '');
    setInvoicePrefix(business.invoicePrefix || 'BM');
    setNextInvoiceSeq(business.nextInvoiceSeq || 1);
    setInvoiceColor(business.invoiceColor || '#14243A');
    setInvoiceTemplate(business.invoiceTemplate || 'modern');
    setAllowNegativeStock(Boolean(business.allowNegativeStock));
    setInvoiceFooter(business.invoiceFooter || 'Thank you for your business.');
    setBankName(business.bankName || '');
    setAccountNumber(business.accountNumber || '');
    setIfscCode(business.ifscCode || '');
    setUpiId(business.upiId || '');
    setPaymentTerms(business.paymentTerms || '');
  }, [business]);

  useEffect(() => {
    if (activeTab === 'notifications') {
      fetch('/api/integrations/status')
        .then((r) => r.json())
        .then((d: { email?: { configured: boolean }; whatsapp?: { configured: boolean } }) => {
          setNotifStatus({
            email: Boolean(d.email?.configured),
            whatsapp: Boolean(d.whatsapp?.configured),
          });
        })
        .catch(() => setNotifStatus({ email: false, whatsapp: false }));
    }
    if (activeTab === 'security' && business) {
      listSupportTickets(business.id, business.ownerId)
        .then(setTickets)
        .catch(() => setTickets([]));
    }
  }, [activeTab, business]);

  const switchTab = (tab: TabKey) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 180 * 1024) {
      toast.error('Logo must be 180 KB or smaller so it embeds cleanly on invoices.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    if (!name.trim()) {
      toast.error('Business name is required.');
      return;
    }
    if (email && !isValidEmail(email)) {
      toast.error('Please enter a valid business email.');
      return;
    }
    if (gstin && !isValidGstin(gstin)) {
      toast.error('GSTIN must be a valid 15-character format (e.g. 27ABCDE1234F1Z5).');
      return;
    }
    setSaving(true);
    try {
      await updateBusinessSettings(business.id, {
        name,
        ownerName,
        email,
        phone,
        businessType,
        gstin,
        address,
        state,
        currency,
        logoDataUrl,
      });
      await refreshWorkspace();
      toast.success('Business profile saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const saveInvoiceSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    if (!invoicePrefix.trim()) {
      toast.error('Invoice prefix is required.');
      return;
    }
    setSaving(true);
    try {
      await updateBusinessSettings(business.id, {
        invoicePrefix,
        nextInvoiceSeq: Math.max(1, Math.floor(Number(nextInvoiceSeq) || 1)),
        invoiceColor,
        invoiceTemplate,
        allowNegativeStock,
        invoiceFooter,
        bankName,
        accountNumber,
        ifscCode,
        upiId,
        paymentTerms,
      });
      await refreshWorkspace();
      toast.success('Invoice settings saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save invoice settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = async () => {
    if (!business) return;
    setExporting(true);
    try {
      const payload = await exportWorkspaceDataJson(business.id, business.ownerId);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `billmate-export-${business.id}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Workspace data exported as JSON.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business || !user) return;
    if (!ticketSubject.trim() || !ticketMessage.trim()) {
      toast.error('Please enter both a subject and a message.');
      return;
    }
    setSubmittingTicket(true);
    try {
      await createSupportTicket({
        businessId: business.id,
        ownerId: business.ownerId,
        userEmail: user.email || business.email || '',
        subject: ticketSubject,
        message: ticketMessage,
      });
      setTicketSubject('');
      setTicketMessage('');
      toast.success('Support ticket submitted.');
      const updated = await listSupportTickets(business.id, business.ownerId);
      setTickets(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit ticket.');
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setDeletingAccount(true);
    try {
      await deleteUserProfile(user.uid);
      if (!usingSupabase) {
        await deleteLocalAccount(user.uid);
      }
      await logout();
      toast.info('Your profile record was deleted and you have been signed out.');
      navigate('/');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete profile.');
    } finally {
      setDeletingAccount(false);
      setShowDeleteConfirm(false);
    }
  };

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'profile', label: 'Business Profile', icon: <Building2 className="w-4 h-4" /> },
    { key: 'invoice', label: 'Invoice Settings', icon: <FileText className="w-4 h-4" /> },
    { key: 'appearance', label: 'Appearance', icon: <Palette className="w-4 h-4" /> },
    { key: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
    { key: 'security', label: 'Security & Support', icon: <Shield className="w-4 h-4" /> },
  ];

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#172437] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12A878]/30 focus:border-[#12A878]';

  return (
    <AppShell
      title="Settings"
      subtitle="Configure your business identity, invoice layout, delivery channels, and data controls."
    >
    <div className="space-y-6">

      {/* Segmented tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-1 w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => switchTab(tab.key)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-[#14243A] dark:bg-[#12A878] text-white'
                : 'text-[#718096] dark:text-slate-400 hover:text-[#14243A] dark:hover:text-white'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'profile' && (
        <form
          onSubmit={saveProfile}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 space-y-5 max-w-3xl"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div className="h-16 w-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] flex items-center justify-center overflow-hidden shrink-0">
              {logoDataUrl ? (
                <img src={logoDataUrl} alt="Business logo" className="h-full w-full object-contain p-1" />
              ) : (
                <Building2 className="w-6 h-6 text-slate-400" />
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[#14243A] dark:text-white">Business logo</p>
              <p className="text-xs text-[#718096] dark:text-slate-400">
                PNG, JPG, or WebP up to 180 KB. Appears on invoices and exported PDFs.
              </p>
              <div className="flex items-center gap-3 pt-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#14243A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5" />
                  Upload logo
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="sr-only" />
                </label>
                {logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoDataUrl('')}
                    className="text-xs font-medium text-[#E45858] hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Business name
              </label>
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Owner name
              </label>
              <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Business email
              </label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Phone number
              </label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Business type
              </label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className={inputClass}
              >
                {BUSINESS_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                GSTIN (optional)
              </label>
              <input
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="27ABCDE1234F1Z5"
                maxLength={15}
                className={`${inputClass} font-[JetBrains_Mono] uppercase`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                State (used for CGST/SGST vs IGST)
              </label>
              <select value={state} onChange={(e) => setState(e.target.value)} className={inputClass}>
                <option value="">Select state</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Default currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className={inputClass}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
              Registered address
            </label>
            <textarea
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save business profile'}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'invoice' && (
        <form
          onSubmit={saveInvoiceSettings}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 space-y-5 max-w-3xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Invoice prefix
              </label>
              <input
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                maxLength={12}
                className={`${inputClass} font-[JetBrains_Mono] uppercase`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Next sequence number
              </label>
              <input
                type="number"
                min={1}
                value={nextInvoiceSeq}
                onChange={(e) => setNextInvoiceSeq(Number(e.target.value))}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Brand accent color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={invoiceColor}
                  onChange={(e) => setInvoiceColor(e.target.value)}
                  className="h-9 w-12 rounded border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                />
                <input
                  value={invoiceColor}
                  onChange={(e) => setInvoiceColor(e.target.value)}
                  className={`${inputClass} font-[JetBrains_Mono]`}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
            <h2 className="text-sm font-bold text-[#14243A] dark:text-white mb-3">
              Bank & UPI payment details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                  Bank name
                </label>
                <input value={bankName} onChange={(e) => setBankName(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                  Account number
                </label>
                <input
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className={`${inputClass} font-[JetBrains_Mono]`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                  IFSC code
                </label>
                <input
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  className={`${inputClass} font-[JetBrains_Mono] uppercase`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                  UPI ID
                </label>
                <input
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourbusiness@upi"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
              Default payment terms
            </label>
            <textarea
              rows={2}
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
              Invoice footer message
            </label>
            <input
              value={invoiceFooter}
              onChange={(e) => setInvoiceFooter(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Default PDF invoice template
              </label>
              <select
                value={invoiceTemplate}
                onChange={(e) => setInvoiceTemplate(e.target.value as InvoiceTemplateId)}
                className={inputClass}
              >
                <option value="modern">Modern (Clean Accent Bar)</option>
                <option value="minimal">Minimal (Airy Typography)</option>
                <option value="corporate">Corporate (Navy Header Band)</option>
                <option value="gst_detailed">GST Detailed (Bordered + HSN/SAC)</option>
                <option value="freelancer">Freelancer (Emerald Side Accent)</option>
              </select>
            </div>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2.5 text-sm text-[#172437] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowNegativeStock}
                  onChange={(e) => setAllowNegativeStock(e.target.checked)}
                  className="rounded border-slate-300 text-[#12A878] focus:ring-[#12A878]"
                />
                <span>Allow negative inventory stock levels</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save invoice settings'}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'appearance' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 space-y-6 max-w-2xl">
          <div>
            <h2 className="text-base font-bold text-[#14243A] dark:text-white">Theme preference</h2>
            <p className="text-xs text-[#718096] dark:text-slate-400 mt-1">
              Choose Light, Dark, or automatically match your operating system preference.
            </p>
            <div className="grid grid-cols-3 gap-3 mt-4">
              {([
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as Array<{ id: ThemePreference; label: string; icon: React.ComponentType<{ className?: string }> }>).map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTheme(opt.id);
                      toast.success(`Theme set to ${opt.label}.`);
                    }}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border text-sm font-semibold transition-colors ${
                      active
                        ? 'border-[#12A878] bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#0E8E65] dark:text-[#34D399]'
                        : 'border-slate-200 dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
            <h2 className="text-base font-bold text-[#14243A] dark:text-white">Interface density</h2>
            <p className="text-xs text-[#718096] dark:text-slate-400 mt-1">
              Compact mode fits more invoice and ledger rows per screen.
            </p>
            <div className="grid grid-cols-2 gap-3 mt-4">
              {([
                { id: 'comfortable', label: 'Comfortable', desc: 'Spacious padding for everyday work' },
                { id: 'compact', label: 'Compact', desc: 'Tighter tables for power users' },
              ] as Array<{ id: UiDensity; label: string; desc: string }>).map((opt) => {
                const active = density === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setDensity(opt.id);
                      toast.success(`Density set to ${opt.label}.`);
                    }}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      active
                        ? 'border-[#12A878] bg-[#E7F8F1] dark:bg-[#12A878]/15'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <p className={`text-sm font-semibold ${active ? 'text-[#0E8E65] dark:text-[#34D399]' : 'text-[#14243A] dark:text-white'}`}>
                      {opt.label}
                    </p>
                    <p className="text-xs text-[#718096] dark:text-slate-400 mt-0.5">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 space-y-5 max-w-2xl">
          <div>
            <h2 className="text-base font-bold text-[#14243A] dark:text-white">Delivery channel readiness</h2>
            <p className="text-sm text-[#718096] dark:text-slate-400 mt-1">
              BillMate AI only sends automated customer reminders when a verified provider is configured on the server.
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#14243A] dark:text-white">Email reminders (Resend)</p>
                <p className="text-xs text-[#718096] dark:text-slate-400 mt-0.5">
                  Requires RESEND_API_KEY and REMINDER_FROM_EMAIL.
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  notifStatus?.email
                    ? 'text-[#0E8E65] dark:text-[#34D399]'
                    : 'text-[#C27803] dark:text-[#FBBF24]'
                }`}
              >
                {notifStatus?.email ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {notifStatus ? (notifStatus.email ? 'Connected' : 'Not configured') : 'Checking...'}
              </span>
            </div>
            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#14243A] dark:text-white">
                  WhatsApp reminders (Cloud API)
                </p>
                <p className="text-xs text-[#718096] dark:text-slate-400 mt-0.5">
                  Requires WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID.
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  notifStatus?.whatsapp
                    ? 'text-[#0E8E65] dark:text-[#34D399]'
                    : 'text-[#C27803] dark:text-[#FBBF24]'
                }`}
              >
                {notifStatus?.whatsapp ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertCircle className="w-4 h-4" />
                )}
                {notifStatus ? (notifStatus.whatsapp ? 'Connected' : 'Not configured') : 'Checking...'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/app/integrations')}
            className="inline-flex items-center px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-[#14243A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            View integration setup details
          </button>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="space-y-6 max-w-3xl">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#14243A] dark:text-white">Export workspace data</h2>
              <p className="text-sm text-[#718096] dark:text-slate-400 mt-1">
                Download your business profile, customers, products, invoices, payments, expenses, and reminders as JSON.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportJson}
              disabled={exporting}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Exporting...' : 'Export JSON'}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-[#12A878]" />
              <h2 className="text-base font-bold text-[#14243A] dark:text-white">Help & Support tickets</h2>
            </div>
            <form onSubmit={handleTicketSubmit} className="space-y-3">
              <input
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="Subject (e.g. GST invoice rounding question)"
                className={inputClass}
              />
              <textarea
                rows={3}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Describe what you need help with..."
                className={inputClass}
              />
              <button
                type="submit"
                disabled={submittingTicket}
                className="px-4 py-2 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold disabled:opacity-60"
              >
                {submittingTicket ? 'Submitting...' : 'Submit support ticket'}
              </button>
            </form>

            {tickets.length > 0 && (
              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#718096] dark:text-slate-400">
                  Recent tickets
                </p>
                {tickets.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg border border-slate-100 dark:border-slate-800 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#14243A] dark:text-white">{t.subject}</p>
                      <p className="text-xs text-[#718096] dark:text-slate-400 line-clamp-1">{t.message}</p>
                    </div>
                    <span className="text-xs font-semibold capitalize text-[#0E8E65] dark:text-[#34D399] whitespace-nowrap">
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#E45858]/30 bg-white dark:bg-[#111A2B] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#E45858]">Delete user profile</h2>
              <p className="text-sm text-[#718096] dark:text-slate-400 mt-1">
                Removes your user profile document and signs you out. Export your workspace data first if you need records.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#E45858] hover:bg-[#c94545] text-white text-sm font-semibold whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              Delete profile
            </button>
          </div>

          <p className="text-xs text-[#718096] dark:text-slate-500">
            Signed in as {user?.email} · Last updated business profile: {formatDateShort(new Date().toISOString().slice(0, 10))}
          </p>
        </div>
      )}

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Delete your profile record?"
        description="This removes your BillMate AI user profile and local account from this device and signs you out immediately. This action cannot be undone."
        confirmLabel="Yes, delete profile"
        destructive
        loading={deletingAccount}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteAccount}
      />
    </div>
    </AppShell>
  );
}
