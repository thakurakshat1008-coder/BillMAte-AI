import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Building2,
  FileText,
  CreditCard,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Save,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  adminFetchOverview,
  adminSavePlanConfig,
  adminUpdateTicketStatus,
  listPlanConfigs,
} from '../services/storageService';
import type {
  AuditLog,
  Business,
  Invoice,
  PlanConfig,
  SubscriptionRecord,
  SupportTicket,
  UserProfile,
} from '../types/models';
import { DEFAULT_PLAN_CONFIGS, formatDateShort, formatMoney } from '../utils/formatters';
import { TableSkeleton } from '../components/UiPrimitives';
import { AppShell } from '../components/AppShell';

interface OverviewData {
  users: UserProfile[];
  businesses: Business[];
  invoices: Invoice[];
  subscriptions: SubscriptionRecord[];
  tickets: SupportTicket[];
  auditLogs: AuditLog[];
}

interface IntegrationStatus {
  gemini: { configured: boolean };
  razorpay: { configured: boolean; mode: string; webhookConfigured: boolean };
  email: { configured: boolean };
  whatsapp: { configured: boolean };
}

type AdminTab = 'overview' | 'plans' | 'tickets' | 'audit';

export function AdminPage() {
  const toast = useToast();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [plans, setPlans] = useState<PlanConfig[]>(DEFAULT_PLAN_CONFIGS);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [savingPlan, setSavingPlan] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, cfg, intRes] = await Promise.all([
        adminFetchOverview(),
        listPlanConfigs(),
        fetch('/api/integrations/status')
          .then((r) => r.json())
          .catch(() => null),
      ]);
      setOverview(ov);
      if (cfg.length > 0) {
        setPlans(
          DEFAULT_PLAN_CONFIGS.map((base) => {
            const found = cfg.find((c) => c.planId === base.planId);
            return found ? { ...base, ...found, features: base.features } : base;
          })
        );
      }
      if (intRes) setIntegrations(intRes as IntegrationStatus);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load admin console data.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const updatePlanField = (
    planId: PlanConfig['planId'],
    field: keyof Omit<PlanConfig, 'features' | 'planId'>,
    value: string | number
  ) => {
    setPlans((prev) =>
      prev.map((p) => (p.planId === planId ? { ...p, [field]: value } : p))
    );
  };

  const handleSavePlan = async (plan: PlanConfig) => {
    setSavingPlan(plan.planId);
    try {
      await adminSavePlanConfig({
        planId: plan.planId,
        name: plan.name,
        tagline: plan.tagline,
        monthlyPriceInr: Number(plan.monthlyPriceInr),
        annualPriceInr: Number(plan.annualPriceInr),
        invoiceLimit: Number(plan.invoiceLimit),
        aiScanLimit: Number(plan.aiScanLimit),
        teamLimit: Number(plan.teamLimit),
      });
      toast.success(`${plan.name} plan configuration saved.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save plan config.');
    } finally {
      setSavingPlan(null);
    }
  };

  const handleTicketStatus = async (ticket: SupportTicket, status: SupportTicket['status']) => {
    try {
      await adminUpdateTicketStatus(ticket, status);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              tickets: prev.tickets.map((t) => (t.id === ticket.id ? { ...t, status } : t)),
            }
          : prev
      );
      toast.success('Ticket status updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update ticket.');
    }
  };

  const totalVolumePaise = (overview?.invoices || []).reduce(
    (sum, inv) => sum + (inv.status !== 'cancelled' ? inv.grandTotalPaise || 0 : 0),
    0
  );
  const paidSubs = (overview?.subscriptions || []).filter((s) => s.planId !== 'free').length;

  return (
    <AppShell
      title="Platform Admin"
      subtitle="Live workspace metrics, plan overrides, support inbox, and integration readiness."
      actions={
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-sm font-semibold text-[#14243A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      }
    >
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#12A878]">
        <ShieldCheck className="w-4 h-4" />
        Protected admin console · Local workspace overview
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-lift rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5">
          <div className="flex items-center justify-between text-[#718096] dark:text-slate-400 text-xs font-semibold">
            <span>Users</span>
            <Users className="w-4 h-4 text-[#12A878]" />
          </div>
          <p className="text-2xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums text-[#14243A] dark:text-white mt-2">
            {overview?.users.length ?? '—'}
          </p>
        </div>
        <div className="card-lift rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5">
          <div className="flex items-center justify-between text-[#718096] dark:text-slate-400 text-xs font-semibold">
            <span>Businesses</span>
            <Building2 className="w-4 h-4 text-[#12A878]" />
          </div>
          <p className="text-2xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums text-[#14243A] dark:text-white mt-2">
            {overview?.businesses.length ?? '—'}
          </p>
        </div>
        <div className="card-lift rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5">
          <div className="flex items-center justify-between text-[#718096] dark:text-slate-400 text-xs font-semibold">
            <span>Invoice volume</span>
            <FileText className="w-4 h-4 text-[#12A878]" />
          </div>
          <p className="text-2xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums text-[#14243A] dark:text-white mt-2">
            {overview ? formatMoney(totalVolumePaise, 'INR') : '—'}
          </p>
        </div>
        <div className="card-lift rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5">
          <div className="flex items-center justify-between text-[#718096] dark:text-slate-400 text-xs font-semibold">
            <span>Paid subscriptions</span>
            <CreditCard className="w-4 h-4 text-[#12A878]" />
          </div>
          <p className="text-2xl font-bold font-[JetBrains_Mono] tracking-[-0.03em] tabular-nums text-[#14243A] dark:text-white mt-2">
            {overview ? paidSubs : '—'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-1 w-fit">
        {(
          [
            ['overview', 'Overview'],
            ['plans', 'Plan Pricing & Limits'],
            ['tickets', `Support Tickets (${overview?.tickets.length ?? 0})`],
            ['audit', 'Audit Logs'],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === key
                ? 'bg-[#14243A] dark:bg-[#12A878] text-white'
                : 'text-[#718096] dark:text-slate-400 hover:text-[#14243A] dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && !overview ? (
        <TableSkeleton rows={5} />
      ) : tab === 'overview' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-bold text-[#14243A] dark:text-white">Registered businesses</h2>
            </div>
            <table className="w-full text-left border-collapse min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
                  <th className="px-5 py-3">Business</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Onboarding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(overview?.businesses || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-[#718096]">
                      No businesses created yet.
                    </td>
                  </tr>
                ) : (
                  (overview?.businesses || []).map((biz) => (
                    <tr key={biz.id}>
                      <td className="px-5 py-3 font-semibold text-[#14243A] dark:text-white">{biz.name}</td>
                      <td className="px-5 py-3 text-xs text-[#718096] dark:text-slate-400">{biz.businessType}</td>
                      <td className="px-5 py-3 text-xs text-[#718096] dark:text-slate-400">{biz.email}</td>
                      <td className="px-5 py-3 text-xs font-semibold">
                        {biz.onboardingCompleted ? (
                          <span className="text-[#0E8E65] dark:text-[#34D399]">Complete</span>
                        ) : (
                          <span className="text-[#C27803] dark:text-[#FBBF24]">Step {biz.onboardingStep}/9</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#14243A] dark:text-white">Server integration status</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {[
                { label: 'Gemini AI Scanner', ok: Boolean(integrations?.gemini.configured) },
                { label: `Razorpay (${integrations?.razorpay.mode || 'test'})`, ok: Boolean(integrations?.razorpay.configured) },
                { label: 'Email (Resend)', ok: Boolean(integrations?.email.configured) },
                { label: 'WhatsApp Cloud API', ok: Boolean(integrations?.whatsapp.configured) },
              ].map((item) => (
                <div key={item.label} className="py-3 flex items-center justify-between">
                  <span className="font-medium text-[#172437] dark:text-slate-200">{item.label}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      item.ok ? 'text-[#0E8E65] dark:text-[#34D399]' : 'text-[#C27803] dark:text-[#FBBF24]'
                    }`}
                  >
                    {item.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    {item.ok ? 'Ready' : 'Unset'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : tab === 'plans' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {plans.map((plan) => (
            <div
              key={plan.planId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#14243A] dark:text-white capitalize">
                  {plan.planId} plan
                </h3>
                <button
                  type="button"
                  disabled={savingPlan === plan.planId}
                  onClick={() => handleSavePlan(plan)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-xs font-semibold disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingPlan === plan.planId ? 'Saving...' : 'Save'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[#718096]">Name</span>
                  <input
                    value={plan.name}
                    onChange={(e) => updatePlanField(plan.planId, 'name', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-1.5 text-sm text-[#172437] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#718096]">Team limit</span>
                  <input
                    type="number"
                    value={plan.teamLimit}
                    onChange={(e) => updatePlanField(plan.planId, 'teamLimit', Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-1.5 text-sm tabular-nums text-[#172437] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#718096]">Monthly (INR)</span>
                  <input
                    type="number"
                    value={plan.monthlyPriceInr}
                    onChange={(e) =>
                      updatePlanField(plan.planId, 'monthlyPriceInr', Number(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-1.5 text-sm tabular-nums text-[#172437] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#718096]">Annual (INR)</span>
                  <input
                    type="number"
                    value={plan.annualPriceInr}
                    onChange={(e) =>
                      updatePlanField(plan.planId, 'annualPriceInr', Number(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-1.5 text-sm tabular-nums text-[#172437] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#718096]">Invoice limit (-1 = unl.)</span>
                  <input
                    type="number"
                    value={plan.invoiceLimit}
                    onChange={(e) => updatePlanField(plan.planId, 'invoiceLimit', Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-1.5 text-sm tabular-nums text-[#172437] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#718096]">AI scan limit</span>
                  <input
                    type="number"
                    value={plan.aiScanLimit}
                    onChange={(e) => updatePlanField(plan.planId, 'aiScanLimit', Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 py-1.5 text-sm tabular-nums text-[#172437] dark:text-white"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      ) : tab === 'tickets' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Subject</th>
                <th className="px-5 py-3">Message</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(overview?.tickets || []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-[#718096]">
                    No support tickets submitted.
                  </td>
                </tr>
              ) : (
                (overview?.tickets || []).map((t) => (
                  <tr key={t.id}>
                    <td className="px-5 py-3 text-xs text-[#718096] dark:text-slate-400">{t.userEmail}</td>
                    <td className="px-5 py-3 font-semibold text-[#14243A] dark:text-white">{t.subject}</td>
                    <td className="px-5 py-3 text-xs text-[#718096] dark:text-slate-400 max-w-xs truncate">
                      {t.message}
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={t.status}
                        onChange={(e) =>
                          handleTicketStatus(t, e.target.value as SupportTicket['status'])
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 py-1 text-xs font-semibold text-[#172437] dark:text-white"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Entity</th>
                <th className="px-5 py-3">Summary</th>
                <th className="px-5 py-3">Business ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(overview?.auditLogs || []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-[#718096]">
                    No audit log entries recorded yet.
                  </td>
                </tr>
              ) : (
                (overview?.auditLogs || []).map((log) => (
                  <tr key={log.id}>
                    <td className="px-5 py-3 font-[JetBrains_Mono] text-xs font-semibold text-[#14243A] dark:text-white">
                      {log.action}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#718096] dark:text-slate-400">
                      {log.entityType}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#172437] dark:text-slate-300">{log.summary}</td>
                    <td className="px-5 py-3 font-[JetBrains_Mono] text-[11px] text-[#718096]">
                      {log.businessId}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-[#718096] dark:text-slate-500">
        Local workspace overview (connect your own cloud auth to enforce server-side admin roles) · Snapshot date: {formatDateShort(new Date().toISOString().slice(0, 10))}
      </p>
    </div>
    </AppShell>
  );
}
