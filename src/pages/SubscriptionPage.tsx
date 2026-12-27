import { Check, FileText, ScanLine, Users, ShieldCheck } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MetricCard, SectionCard } from '../components/DesignSystem';
import { useAuth } from '../context/AuthContext';

export function SubscriptionPage() {
  const { business, usage } = useAuth();
  const invoicesUsed = usage?.invoicesCreated || 0;
  const scansUsed = usage?.aiScansUsed || 0;

  return (
    <AppShell
      title="Plan & Usage"
      subtitle="BillMate AI is completely free during open access — all features unlocked."
    >
      <div className="space-y-6">
        {/* Hero Free Forever banner */}
        <div className="rounded-2xl border-2 border-[#12A878] bg-white dark:bg-[#111A2B] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#12A878]">
              <ShieldCheck className="w-4 h-4" />
              Active Plan · Open Access
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-[Manrope] tracking-[-0.02em] text-[#14243A] dark:text-white">
              BillMate AI Free Forever
            </h2>
            <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              Your workspace ({business?.name || 'Active workspace'}) enjoys unrestricted access to GST invoicing, AI bill scanning, CRM, payment ledgers, reporting, and team seats at ₹0.
            </p>
          </div>
          <div className="lg:text-right shrink-0">
            <p className="font-[JetBrains_Mono] text-4xl sm:text-5xl font-bold tracking-[-0.04em] tabular-nums text-[#14243A] dark:text-white">
              ₹0
            </p>
            <p className="text-xs text-[#718096] dark:text-slate-400 mt-1">
              per month · no card required
            </p>
          </div>
        </div>

        {/* Live Usage Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricCard
            label="Invoices created this month"
            value={String(invoicesUsed)}
            sublabel="Unlimited (fair-use policy)"
            icon={<FileText className="w-4 h-4" />}
            tone="emerald"
          />
          <MetricCard
            label="AI bill scans this month"
            value={String(scansUsed)}
            sublabel="Unlimited (Free access)"
            icon={<ScanLine className="w-4 h-4" />}
            tone="navy"
          />
          <MetricCard
            label="Team seat allowance"
            value="Up to 25"
            sublabel="Owner, Admin & Staff roles"
            icon={<Users className="w-4 h-4" />}
            tone="emerald"
          />
        </div>

        {/* Included Features */}
        <SectionCard
          title="Everything included in your free workspace"
          description="No locked modules or paywalls across your account"
          padded
        >
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-sm text-[#172437] dark:text-slate-200">
            {[
              'Unlimited GST-ready invoices',
              'CGST / SGST / IGST integer-paise math',
              'Branded PDF downloads & printing',
              'AI Invoice Scanner (image & PDF)',
              'Customer CRM & credit ledger',
              'Product & service SKU catalog',
              'Manual & partial payment logging',
              'Razorpay server HMAC verification',
              'Expense tracking & categories',
              'Pre-due & overdue reminder templates',
              'Revenue, GST & cash flow reports',
              'CSV & JSON workspace data exports',
              'Up to 25 workspace team members',
              'Light & dark mode + ⌘K palette',
              'Protected audit trail & support tickets',
            ].map((feature) => (
              <li key={feature} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#12A878] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </SectionCard>

        <p className="text-xs text-[#718096] dark:text-slate-500">
          Optional third-party integrations (Razorpay online checkout, Resend email delivery, and Meta WhatsApp Cloud API) remain configurable under Integrations using your own server credentials.
        </p>
      </div>
    </AppShell>
  );
}
