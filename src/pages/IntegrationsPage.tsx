import React, { useEffect, useState } from 'react';
import {
  ScanLine,
  CreditCard,
  Mail,
  MessageSquare,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { AppShell } from '../components/AppShell';

interface IntegrationStatusPayload {
  gemini: { configured: boolean; label: string };
  razorpay: {
    configured: boolean;
    webhookConfigured: boolean;
    mode: 'test' | 'live';
    keyIdPreview: string | null;
  };
  email: { configured: boolean; provider: string };
  whatsapp: { configured: boolean; provider: string };
}

export function IntegrationsPage() {
  const toast = useToast();
  const [status, setStatus] = useState<IntegrationStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/integrations/status');
      if (!res.ok) throw new Error('Could not read server integration status.');
      const data = (await res.json()) as IntegrationStatusPayload;
      setStatus(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status check failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cards = status
    ? [
        {
          id: 'gemini',
          title: 'AI Invoice Scanner',
          provider: 'Server-side document extraction',
          icon: <ScanLine className="w-5 h-5" />,
          configured: status.gemini.configured,
          statusText: status.gemini.configured ? 'Connected' : 'Not configured',
          detail: status.gemini.configured
            ? 'Image and PDF bills can be extracted into structured line items and GST totals.'
            : 'Requires GEMINI_API_KEY configured in your hosting Secrets panel.',
          envVars: ['GEMINI_API_KEY'],
          note: 'Scanned drafts are reviewed before saving; no document is stored on the server.',
        },
        {
          id: 'razorpay',
          title: 'Razorpay Payments',
          provider: 'Online checkout & webhook verification',
          icon: <CreditCard className="w-5 h-5" />,
          configured: status.razorpay.configured,
          statusText: status.razorpay.configured
            ? `Configured (${status.razorpay.mode} mode)`
            : 'Not configured',
          detail: status.razorpay.configured
            ? `Key ID ${status.razorpay.keyIdPreview || 'active'} · Webhook verification ${
                status.razorpay.webhookConfigured ? 'enabled' : 'missing secret'
              }.`
            : 'Add your Razorpay server secrets to enable verified online checkout and HMAC webhook reconciliation.',
          envVars: [
            'RAZORPAY_KEY_ID',
            'RAZORPAY_KEY_SECRET',
            'RAZORPAY_WEBHOOK_SECRET',
            'RAZORPAY_MODE',
          ],
          note: 'BillMate AI never fakes payment confirmation when gateway keys are absent.',
        },
        {
          id: 'email',
          title: 'Email Reminders',
          provider: status.email.provider,
          icon: <Mail className="w-5 h-5" />,
          configured: status.email.configured,
          statusText: status.email.configured ? 'Connected' : 'Not configured',
          detail: status.email.configured
            ? 'Transactional payment reminders can be dispatched through Resend.'
            : 'Configure Resend API credentials to send automated invoice reminders by email.',
          envVars: ['RESEND_API_KEY', 'REMINDER_FROM_EMAIL'],
          note: 'Reminders are logged honestly as not_sent_unconfigured when credentials are missing.',
        },
        {
          id: 'whatsapp',
          title: 'WhatsApp Business Reminders',
          provider: status.whatsapp.provider,
          icon: <MessageSquare className="w-5 h-5" />,
          configured: status.whatsapp.configured,
          statusText: status.whatsapp.configured ? 'Connected' : 'Not configured',
          detail: status.whatsapp.configured
            ? 'Approved reminder templates can be sent via WhatsApp Business Cloud API.'
            : 'Connect a Meta WhatsApp Business phone number ID and access token to enable WhatsApp delivery.',
          envVars: ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
          note: 'No messages are simulated as sent without a verified provider response.',
        },
      ]
    : [];

  return (
    <AppShell
      title="Integrations"
      subtitle="Live readiness of server-side payment, extraction, and messaging providers."
      actions={
        <button
          type="button"
          onClick={loadStatus}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-sm font-semibold text-[#14243A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      }
    >
    <div className="space-y-6">

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-5 py-4 flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-[#12A878] mt-0.5 shrink-0" />
        <p className="text-xs leading-relaxed text-[#718096] dark:text-slate-400">
          For your security, API keys and webhook secrets are never entered or stored in the browser. Configure the environment variables listed below in your deployment host&apos;s <span className="font-semibold text-[#172437] dark:text-slate-200">Settings &gt; Secrets</span> panel, then restart the server.
        </p>
      </div>

      {loading && !status ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] animate-pulse p-6"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {cards.map((card) => (
            <div
              key={card.id}
              className="card-lift rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E7F8F1] dark:bg-[#12A878]/15 text-[#12A878]">
                      {card.icon}
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#14243A] dark:text-white leading-tight">
                        {card.title}
                      </h2>
                      <p className="text-xs text-[#718096] dark:text-slate-400 mt-0.5">{card.provider}</p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                      card.configured
                        ? 'text-[#0E8E65] dark:text-[#34D399]'
                        : 'text-[#C27803] dark:text-[#FBBF24]'
                    }`}
                  >
                    {card.configured ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    {card.statusText}
                  </span>
                </div>

                <p className="text-sm text-[#172437] dark:text-slate-300 leading-relaxed mb-4">
                  {card.detail}
                </p>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#718096] dark:text-slate-500 mb-2">
                    Server environment variables
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {card.envVars.map((envVar) => (
                      <code
                        key={envVar}
                        className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-[JetBrains_Mono] text-[11px] text-[#14243A] dark:text-slate-200"
                      >
                        {envVar}
                      </code>
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#718096] dark:text-slate-400 leading-relaxed">{card.note}</p>
            </div>
          ))}
        </div>
      )}
    </div>
    </AppShell>
  );
}
