import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  AlertCircle,
  TrendingUp,
  Clock,
  AlertTriangle,
  Percent,
  Package,
  Users,
  Trash2,
  Info,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { SurfaceCard, SkeletonBlock } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { listCustomers, listExpenses, listInvoices, listPayments, listProducts } from '../services/storageService';
import type { Customer, Expense, Invoice, PaymentRecord, Product } from '../types/models';
import { formatCompactNumber, formatMoney as formatCurrency, getTodayIso } from '../utils/formatters';
import { generateCalculatedInsights, summarizeByHsnSac } from '../utils/analytics';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  error?: boolean;
}

const SUGGESTIONS = [
  'Summarize my business performance and net profit estimate',
  'Which customers have the highest overdue balances?',
  'Explain my GST output vs input tax credit position',
  'What are my top expenses and cost-saving ideas?',
  'Which products or services drive the most revenue?',
];

export function CopilotPage() {
  const { business } = useAuth();
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!business) {
      setLoading(false);
      return;
    }
    let active = true;
    Promise.all([
      listInvoices(business.id, business.ownerId),
      listPayments(business.id, business.ownerId),
      listExpenses(business.id, business.ownerId),
      listCustomers(business.id, business.ownerId),
      listProducts(business.id, business.ownerId),
      fetch('/api/integrations/status')
        .then((r) => r.json())
        .catch(() => null),
    ])
      .then(([inv, pay, exp, cust, prod, status]) => {
        if (!active) return;
        setInvoices(inv);
        setPayments(pay);
        setExpenses(exp);
        setCustomers(cust);
        setProducts(prod);
        setGeminiConfigured(Boolean(status?.gemini?.configured));
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [business]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const currency = business?.currency || 'INR';
  const today = getTodayIso();

  const insights = useMemo(
    () =>
      generateCalculatedInsights({
        invoices,
        payments,
        expenses,
        products,
        currency,
        todayIso: today,
      }),
    [invoices, payments, expenses, products, currency, today]
  );

  const workspaceContext = useMemo(() => {
    const activeInvs = invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft');
    const totalBilledPaise = activeInvs.reduce((s, i) => s + i.grandTotalPaise, 0);
    const totalCollectedPaise = payments
      .filter((p) => p.status !== 'refunded' && p.status !== 'failed')
      .reduce((s, p) => s + p.amountPaise, 0);
    const outstandingPaise = activeInvs.reduce((s, i) => s + i.balanceDuePaise, 0);
    const overdue = activeInvs.filter((i) => i.balanceDuePaise > 0 && (i.status === 'overdue' || i.dueDate < today));
    const totalExpensesPaise = expenses.reduce((s, e) => s + e.amountPaise + e.taxPaise, 0);
    const outputGstPaise = activeInvs.reduce((s, i) => s + i.totalTaxPaise, 0);
    const inputGstPaise = expenses.reduce((s, e) => s + e.taxPaise, 0);

    const custDue = new Map<string, number>();
    for (const i of activeInvs) {
      if (i.balanceDuePaise > 0) {
        custDue.set(i.customerName, (custDue.get(i.customerName) || 0) + i.balanceDuePaise);
      }
    }
    const topDebtors = Array.from(custDue.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, duePaise]) => ({ name, due: formatCurrency(duePaise, currency) }));

    const catMap = new Map<string, number>();
    for (const e of expenses) {
      const cat = e.category || 'Uncategorized';
      catMap.set(cat, (catMap.get(cat) || 0) + e.amountPaise + e.taxPaise);
    }
    const topExpenseCategories = Array.from(catMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([category, amountPaise]) => ({ category, amount: formatCurrency(amountPaise, currency) }));

    const itemMap = new Map<string, number>();
    for (const i of activeInvs) {
      for (const it of i.items) {
        if (!it.description) continue;
        itemMap.set(it.description, (itemMap.get(it.description) || 0) + it.lineTotalPaise);
      }
    }
    const topItems = Array.from(itemMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([item, revenuePaise]) => ({ item, revenue: formatCurrency(revenuePaise, currency) }));

    const hsnSummary = summarizeByHsnSac(invoices).slice(0, 8).map((r) => ({
      hsnSac: r.hsnSac,
      ratePercent: r.taxRatePercent,
      taxable: formatCurrency(r.taxablePaise, currency),
      tax: formatCurrency(r.taxPaise, currency),
    }));

    return {
      businessName: business?.name || 'Workspace',
      currency,
      asOfDate: today,
      counts: {
        totalInvoices: invoices.length,
        activeInvoices: activeInvs.length,
        overdueInvoices: overdue.length,
        customers: customers.length,
        products: products.length,
        expenses: expenses.length,
      },
      totals: {
        totalBilled: formatCurrency(totalBilledPaise, currency),
        totalCollected: formatCurrency(totalCollectedPaise, currency),
        outstandingReceivables: formatCurrency(outstandingPaise, currency),
        overdueAmount: formatCurrency(overdue.reduce((s, i) => s + i.balanceDuePaise, 0), currency),
        totalExpenses: formatCurrency(totalExpensesPaise, currency),
        netProfitEstimate: formatCurrency(totalBilledPaise - totalExpensesPaise, currency),
        outputGstCollected: formatCurrency(outputGstPaise, currency),
        expenseGstInputCreditEstimate: formatCurrency(inputGstPaise, currency),
        netGstPayableEstimate: formatCurrency(outputGstPaise - inputGstPaise, currency),
      },
      topDebtors,
      overdueList: overdue.slice(0, 10).map((i) => ({
        invoiceNumber: i.invoiceNumber,
        customer: i.customerName,
        dueDate: i.dueDate,
        balanceDue: formatCurrency(i.balanceDuePaise, currency),
      })),
      topExpenseCategories,
      topItems,
      hsnSummary,
    };
  }, [business, invoices, payments, expenses, customers, products, currency, today]);

  const sendQuestion = async (raw: string) => {
    const text = raw.trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setQuestion('');
    setSending(true);

    try {
      const res = await fetch('/api/ai/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: text,
          context: workspaceContext,
          history: nextMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok || !data.answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            text: data.error || 'AI Copilot is currently unavailable. Review the verified calculated insights on the left.',
            createdAt: new Date().toISOString(),
            error: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: data.answer!,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach the BillMate AI server. Please try again.',
          createdAt: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const iconForCategory = (cat: string) => {
    switch (cat) {
      case 'receivables':
        return Users;
      case 'upcoming':
        return Clock;
      case 'gst':
        return Percent;
      case 'inventory':
        return Package;
      case 'expense':
        return AlertTriangle;
      default:
        return TrendingUp;
    }
  };

  return (
    <AppShell
      title="BillMate AI Copilot"
      subtitle="Grounded answers and deterministic financial insights from your live workspace data"
      actions={
        messages.length > 0 ? (
          <button
            type="button"
            onClick={() => setMessages([])}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#E45858] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear chat
          </button>
        ) : undefined
      }
    >
      {loading ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <SkeletonBlock className="lg:col-span-4 h-96" />
          <SkeletonBlock className="lg:col-span-8 h-96" />
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Verified Deterministic Insights (Always Available) */}
          <div className="lg:col-span-4 space-y-4">
            <SurfaceCard className="p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-bold text-[#14243A] dark:text-white font-[Manrope]">
                  Calculated Business Insights
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0E8E65] dark:text-[#34D399]">
                  Verified math
                </span>
              </div>
              <p className="text-xs text-[#718096] dark:text-slate-400 mb-4">
                Computed directly from your invoices, payments, expenses, and catalog—no AI required.
              </p>

              {insights.length === 0 ? (
                <p className="text-xs text-[#718096] py-6 text-center">
                  Create your first invoice or expense to unlock live financial insights.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {insights.map((ins) => {
                    const Icon = iconForCategory(ins.category);
                    const tone =
                      ins.severity === 'warning'
                        ? 'text-[#E8A23B]'
                        : ins.severity === 'positive'
                        ? 'text-[#12A878]'
                        : 'text-[#14243A] dark:text-slate-200';
                    return (
                      <div
                        key={ins.id}
                        className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1220]/70"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${tone}`} />
                            <p className="text-xs font-bold text-[#14243A] dark:text-white">{ins.title}</p>
                          </div>
                          {ins.metric && (
                            <span className="text-xs font-bold tabular-nums text-[#14243A] dark:text-white shrink-0">
                              {ins.metric}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#718096] dark:text-slate-400 mt-1 pl-6">{ins.detail}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfaceCard>

            <SurfaceCard className="p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#718096] mb-2">
                Context Snapshot Shared on Ask
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1220]">
                  <p className="text-[#718096] text-[10px]">Invoices</p>
                  <p className="font-bold tabular-nums text-[#14243A] dark:text-white">{invoices.length}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1220]">
                  <p className="text-[#718096] text-[10px]">Expenses</p>
                  <p className="font-bold tabular-nums text-[#14243A] dark:text-white">{expenses.length}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1220]">
                  <p className="text-[#718096] text-[10px]">Billed Total</p>
                  <p className="font-bold tabular-nums text-[#14243A] dark:text-white">
                    {formatCompactNumber(
                      invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft').reduce((s, i) => s + i.grandTotalPaise, 0),
                      currency
                    )}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1220]">
                  <p className="text-[#718096] text-[10px]">Expenses Total</p>
                  <p className="font-bold tabular-nums text-[#14243A] dark:text-white">
                    {formatCompactNumber(
                      expenses.reduce((s, e) => s + e.amountPaise + e.taxPaise, 0),
                      currency
                    )}
                  </p>
                </div>
              </div>
              <p className="flex items-start gap-1.5 text-[10px] text-[#718096] mt-3">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                Only aggregated totals and invoice numbers needed for analysis are sent to the server endpoint—never passwords or bank credentials.
              </p>
            </SurfaceCard>
          </div>

          {/* Right: AI Chat Workspace */}
          <SurfaceCard className="lg:col-span-8 flex flex-col min-h-[540px] max-h-[75vh]">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#E7F8F1] dark:bg-[#12A878]/15 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[#12A878]" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#14243A] dark:text-white font-[Manrope]">
                    AI Finance Analyst
                  </h2>
                  <p className="text-[11px] text-[#718096] dark:text-slate-400">
                    Answers strictly from your BillMate AI workspace metrics
                  </p>
                </div>
              </div>
              {geminiConfigured === false && (
                <span className="text-[11px] font-semibold text-[#E8A23B]">
                  AI key pending on server
                </span>
              )}
            </div>

            {geminiConfigured === false && (
              <div className="mx-5 mt-4 p-3 rounded-xl border border-[#E8A23B]/40 bg-[#FEF6E8] dark:bg-[#E8A23B]/10 flex items-start gap-2.5 text-xs text-[#7D4F09] dark:text-[#F4C46A]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  The live AI chat endpoint requires <code className="font-[JetBrains_Mono]">GEMINI_API_KEY</code> on the server. All <strong>Calculated Business Insights</strong> on the left are computed locally and always stay live.
                </span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="py-8 space-y-5">
                  <div className="text-center max-w-md mx-auto">
                    <p className="text-base font-bold text-[#14243A] dark:text-white font-[Manrope]">
                      Ask anything about your billing, GST, or cash flow
                    </p>
                    <p className="text-xs text-[#718096] dark:text-slate-400 mt-1">
                      Select a starter prompt below or type your own business question.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => sendQuestion(s)}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-xs font-medium text-[#14243A] dark:text-slate-200 hover:border-[#12A878] hover:text-[#0E8E65] dark:hover:text-[#34D399] transition-colors text-left"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#14243A] text-white dark:bg-[#12A878]'
                          : m.error
                          ? 'border border-[#E45858]/40 bg-[#FDF2F2] dark:bg-[#E45858]/10 text-[#991B1B] dark:text-[#FCA5A5]'
                          : 'bg-slate-100/90 dark:bg-[#0B1220] text-[#172437] dark:text-slate-200 border border-slate-200/70 dark:border-slate-800'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))
              )}
              {sending && (
                <div className="flex justify-start">
                  <div className="rounded-2xl px-4 py-3 bg-slate-100 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 text-xs text-[#718096]">
                    Analyzing your workspace metrics...
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuestion(question);
              }}
              className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-end gap-2"
            >
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendQuestion(question);
                  }
                }}
                rows={1}
                placeholder="Ask e.g. How much GST is payable after input tax credit?"
                className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm text-[#14243A] dark:text-white focus:border-[#12A878] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || question.trim().length < 2}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] disabled:opacity-50 transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            </form>
          </SurfaceCard>
        </div>
      )}
    </AppShell>
  );
}
