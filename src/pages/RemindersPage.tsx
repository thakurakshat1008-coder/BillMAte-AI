import React, { useEffect, useState } from 'react';
import { BellRing, Plus, Send, Trash2, AlertCircle } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deleteReminder,
  listInvoices,
  listNotificationLogs,
  listReminders,
  saveReminder,
  writeNotificationLog,
} from '../services/storageService';
import type { Invoice, NotificationLog, ReminderChannel, ReminderRecord, ReminderTemplateType } from '../types/models';
import { formatDateShort, formatPlainAmount, getTodayIso } from '../utils/formatters';
import { renderReminderMessage } from '../utils/invoiceMath';

export function RemindersPage() {
  const { business } = useAuth();
  const { showToast } = useToast();
  const [reminders, setReminders] = useState<ReminderRecord[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [status, setStatus] = useState<{ emailConfigured: boolean; whatsappConfigured: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [invoiceId, setInvoiceId] = useState('');
  const [channel, setChannel] = useState<ReminderChannel>('email');
  const [templateType, setTemplateType] = useState<ReminderTemplateType>('before_due');
  const [scheduledDate, setScheduledDate] = useState(getTodayIso());
  const [message, setMessage] = useState('');

  const load = async () => {
    if (!business) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [rem, inv, lg] = await Promise.all([
        listReminders(business.id, business.ownerId),
        listInvoices(business.id, business.ownerId),
        listNotificationLogs(business.id, business.ownerId),
      ]);
      setReminders(rem);
      setInvoices(inv.filter((i) => i.status !== 'cancelled' && i.status !== 'paid' && i.balanceDuePaise > 0));
      setLogs(lg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    void fetch('/api/reminders/status')
      .then((r) => r.json())
      .then((d: { emailConfigured: boolean; whatsappConfigured: boolean }) => setStatus(d))
      .catch(() => setStatus(null));
  }, [business]);

  const applyTemplate = (invId: string, tpl: ReminderTemplateType) => {
    const inv = invoices.find((i) => i.id === invId);
    if (!inv) return;
    setMessage(
      renderReminderMessage(tpl, {
        customerName: inv.customerName,
        invoiceNumber: inv.invoiceNumber,
        amountFormatted: formatPlainAmount(inv.balanceDuePaise),
        dueDate: formatDateShort(inv.dueDate),
      })
    );
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv) return;
    await saveReminder({
      businessId: business.id,
      ownerId: business.ownerId,
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerId: inv.customerId,
      customerName: inv.customerName,
      amountPaise: inv.balanceDuePaise,
      dueDate: inv.dueDate,
      channel,
      templateType,
      message,
      scheduledDate,
      status: 'scheduled',
    });
    showToast('Reminder scheduled', `${inv.invoiceNumber} via ${channel}.`, 'success');
    setShowForm(false);
    await load();
  };

  const handleSendNow = async (rem: ReminderRecord) => {
    if (!business) return;
    const inv = invoices.find((i) => i.id === rem.invoiceId);
    const recipient = rem.channel === 'email' ? inv?.customerEmail || '' : inv?.customerPhone || '';
    if (!recipient) {
      showToast('Missing contact', `Add a customer ${rem.channel === 'email' ? 'email' : 'phone number'} first.`, 'error');
      return;
    }

    const res = await fetch('/api/reminders/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: rem.channel,
        recipient,
        subject: `Payment reminder: ${rem.invoiceNumber}`,
        message: rem.message,
      }),
    });
    const data = (await res.json()) as { sent?: boolean; error?: string; code?: string };

    if (!res.ok) {
      await saveReminder({ ...rem, status: 'not_sent_unconfigured' });
      await writeNotificationLog({
        businessId: business.id,
        ownerId: business.ownerId,
        channel: rem.channel,
        recipient,
        subject: rem.invoiceNumber,
        status: data.code === 'INTEGRATION_NOT_CONFIGURED' ? 'not_configured' : 'failed',
        detail: data.error || 'Provider not configured',
      });
      showToast('Not sent', data.error || 'Provider not configured.', 'error');
    } else {
      await saveReminder({ ...rem, status: 'sent' });
      await writeNotificationLog({
        businessId: business.id,
        ownerId: business.ownerId,
        channel: rem.channel,
        recipient,
        subject: rem.invoiceNumber,
        status: 'sent',
        detail: 'Delivered via connected provider API',
      });
      showToast('Reminder sent', `Delivered to ${recipient}.`, 'success');
    }
    await load();
  };

  return (
    <AppShell
      title="Reminders"
      subtitle="Pre-due and overdue reminder schedules with real delivery logs"
      actions={
        <button
          type="button"
          onClick={() => {
            if (invoices[0]) {
              setInvoiceId(invoices[0].id);
              applyTemplate(invoices[0].id, templateType);
            }
            setShowForm(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs sm:text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          Schedule Reminder
        </button>
      }
    >
      {status && (!status.emailConfigured || !status.whatsappConfigured) && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#E8A23B]/40 bg-[#E8A23B]/10 px-4 py-3 text-xs text-[#172437] dark:text-slate-200">
          <AlertCircle className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
          <p>
            Provider status — Email (Resend): <strong>{status.emailConfigured ? 'Connected' : 'Not configured'}</strong> · WhatsApp Business API: <strong>{status.whatsappConfigured ? 'Connected' : 'Not configured'}</strong>. Sending stays honestly blocked until API credentials are configured in server secrets.
          </p>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={4} />
      ) : reminders.length === 0 ? (
        <EmptyState
          icon={<BellRing className="w-6 h-6" />}
          title="No reminders scheduled"
          description="Create pre-due or overdue reminder templates linked to open invoices."
          actionLabel="Schedule Reminder"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] divide-y divide-slate-100 dark:divide-slate-800">
            {reminders.map((r) => (
              <div key={r.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#14243A] dark:text-white">
                    {r.customerName} <span className="font-mono text-xs font-normal text-[#718096]">· {r.invoiceNumber}</span>
                  </p>
                  <p className="text-xs text-[#718096] mt-0.5">
                    {r.channel.toUpperCase()} · {r.templateType.replace('_', ' ')} · Scheduled {formatDateShort(r.scheduledDate)} · Status: <strong className="capitalize">{r.status.replace(/_/g, ' ')}</strong>
                  </p>
                  <p className="text-xs text-[#475569] dark:text-slate-300 mt-2 bg-slate-50 dark:bg-[#0B1220] p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    {r.message}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleSendNow(r)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Now
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteReminder(r.id);
                      await load();
                    }}
                    aria-label="Delete reminder"
                    className="p-2 rounded-lg text-[#E45858] hover:bg-[#E45858]/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5">
            <h2 className="text-sm font-bold text-[#14243A] dark:text-white mb-3">Notification History</h2>
            {logs.length === 0 ? (
              <p className="text-xs text-[#718096]">No send attempts logged yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {logs.map((l) => (
                  <div key={l.id} className="py-2 flex justify-between gap-3">
                    <span>{l.channel.toUpperCase()} → {l.recipient} ({l.subject})</span>
                    <span className={l.status === 'sent' ? 'text-[#12A878] font-semibold' : 'text-[#C27803] font-semibold'}>
                      {l.status.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSchedule} className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A] dark:text-white">Schedule Payment Reminder</h2>
            {invoices.length === 0 ? (
              <p className="text-xs text-[#718096]">No open unpaid invoices available.</p>
            ) : (
              <>
                <select
                  value={invoiceId}
                  onChange={(e) => {
                    setInvoiceId(e.target.value);
                    applyTemplate(e.target.value, templateType);
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                >
                  <option value="">Select open invoice...</option>
                  {invoices.map((i) => (
                    <option key={i.id} value={i.id}>{i.invoiceNumber} — {i.customerName}</option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-3">
                  <select value={channel} onChange={(e) => setChannel(e.target.value as ReminderChannel)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm">
                    <option value="email">Email</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                  <select
                    value={templateType}
                    onChange={(e) => {
                      const t = e.target.value as ReminderTemplateType;
                      setTemplateType(t);
                      applyTemplate(invoiceId, t);
                    }}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm"
                  >
                    <option value="before_due">Before due</option>
                    <option value="after_due">After due</option>
                  </select>
                  <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
                </div>
                <textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-2 text-sm" />
              </>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">Cancel</button>
              {invoices.length > 0 && (
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#12A878] text-white text-xs font-semibold">Save Reminder</button>
              )}
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
