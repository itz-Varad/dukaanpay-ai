import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Search,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { AppLanguage, InvoiceRecord, InvoiceStatus } from '../types';
import { WEEKLY_BUDGET_PAISE, formatINR, formatShortTime } from '../lib/money';
import { I18N } from '../lib/i18n';
import { StatusBadge } from './StatusBadge';
import { MaskedValue } from './MaskedValue';

interface OverviewTabProps {
  language: AppLanguage;
  invoices: InvoiceRecord[];
  blurred: boolean;
  weeklyPaidPaise: number;
  onSelectInvoice: (inv: InvoiceRecord) => void;
  onNavigateTab: (tab: 'scan' | 'approvals' | 'minipo' | 'proof') => void;
}

export function OverviewTab({
  language,
  invoices,
  blurred,
  weeklyPaidPaise,
  onSelectInvoice,
  onNavigateTab,
}: OverviewTabProps) {
  const t = I18N[language];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'FLAGGED' | 'PAID' | 'REJECTED'>('ALL');

  const stats = useMemo(() => {
    const heldInvoices = invoices.filter((i) => i.status === 'FLAGGED');
    const paidInvoices = invoices.filter((i) => i.status === 'PAID');
    const protectedInvoices = invoices.filter(
      (i) => i.status === 'FLAGGED' || i.status === 'REJECTED'
    );

    return {
      heldCount: heldInvoices.length,
      heldPaise: heldInvoices.reduce((a, b) => a + b.totalPaise, 0),
      paidCount: paidInvoices.length,
      paidPaise: paidInvoices.reduce((a, b) => a + b.totalPaise, 0),
      protectedCount: protectedInvoices.length,
      protectedPaise: protectedInvoices.reduce((a, b) => a + b.totalPaise, 0),
    };
  }, [invoices]);

  const budgetPct = Math.min(100, Math.round((weeklyPaidPaise / WEEKLY_BUDGET_PAISE) * 100));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.supplierName.toLowerCase().includes(q) ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.id.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const getStatusLabel = (status: InvoiceStatus) => {
    switch (status) {
      case 'PAID':
        return t.statusPaid;
      case 'FLAGGED':
        return t.statusFlagged;
      case 'CLEAR':
        return t.statusClear;
      case 'APPROVED':
        return t.statusApproved;
      case 'REJECTED':
        return t.statusRejected;
      case 'PAYING':
        return t.statusPaying;
      case 'FAILED':
        return t.statusFailed;
      case 'RECEIVED':
        return t.statusReceived;
      case 'EXTRACTED':
        return t.statusExtracted;
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[#525866] dark:text-[#9CA3AF]">
            <span className="text-xs font-semibold">{t.kpiProtected}</span>
            <ShieldCheck className="w-4 h-4 text-[#166B31] dark:text-[#34C26B]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums mt-2 text-[#181A1F] dark:text-[#F4F5F7]">
            <MaskedValue blurred={blurred}>{formatINR(stats.protectedPaise)}</MaskedValue>
          </p>
          <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-1">
            {stats.protectedCount} risky {stats.protectedCount === 1 ? 'bill' : 'bills'} stopped from auto-pay
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('approvals')}
          className="text-left rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] hover:border-[#C2410C] dark:hover:border-[#FB923C] transition-colors p-4 sm:p-5 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-[#525866] dark:text-[#9CA3AF]">
            <span className="text-xs font-semibold">{t.kpiHeld}</span>
            <AlertTriangle className="w-4 h-4 text-[#C2410C] dark:text-[#FB923C]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums mt-2 text-[#181A1F] dark:text-[#F4F5F7]">
            <MaskedValue blurred={blurred}>{formatINR(stats.heldPaise)}</MaskedValue>
          </p>
          <p className="text-xs text-[#C2410C] dark:text-[#FB923C] font-medium mt-1 flex items-center gap-1">
            <span>{stats.heldCount} awaiting owner review</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </p>
        </button>

        <div className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[#525866] dark:text-[#9CA3AF]">
            <span className="text-xs font-semibold">{t.kpiPaid}</span>
            <CheckCircle2 className="w-4 h-4 text-[#166B31] dark:text-[#34C26B]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums mt-2 text-[#181A1F] dark:text-[#F4F5F7]">
            <MaskedValue blurred={blurred}>{formatINR(stats.paidPaise)}</MaskedValue>
          </p>
          <p className="text-xs text-[#166B31] dark:text-[#34C26B] mt-1">
            {stats.paidCount} settled via UPI sandbox
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[#525866] dark:text-[#9CA3AF]">
            <span className="text-xs font-semibold">{t.kpiBudget}</span>
            <Wallet className="w-4 h-4 text-[#181A1F] dark:text-[#9CA3AF]" aria-hidden="true" />
          </div>
          <p className="font-display text-xl font-bold tabular-nums mt-2 text-[#181A1F] dark:text-[#F4F5F7]">
            <MaskedValue blurred={blurred}>{formatINR(weeklyPaidPaise)}</MaskedValue>{' '}
            <span className="text-xs font-medium text-[#525866] dark:text-[#9CA3AF]">
              / ₹50,000
            </span>
          </p>
          <div
            className="mt-2.5 h-2 rounded-full bg-[#DFE2E8] dark:bg-[#2B303B] overflow-hidden"
            role="progressbar"
            aria-valuenow={budgetPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Weekly budget usage"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                budgetPct >= 90
                  ? 'bg-[#B42318] dark:bg-[#F97066]'
                  : budgetPct >= 70
                    ? 'bg-[#C2410C] dark:bg-[#FB923C]'
                    : 'bg-[#166B31] dark:bg-[#34C26B]'
              }`}
              style={{ width: `${Math.max(4, budgetPct)}%` }}
            />
          </div>
          <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-1.5 tabular-nums">
            {budgetPct}% of weekly cap used
          </p>
        </div>
      </div>

      {/* Recent Invoices Table */}
      <section className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFE2E8] dark:border-[#2B303B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#181A1F] dark:text-[#F4F5F7]">
              {t.recentInvoices}
            </h2>
            <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">
              Click any invoice row to inspect its lifecycle, risk flags, and hash fingerprint.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#525866] dark:text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search supplier or bill #"
                aria-label="Search invoices"
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] text-[#181A1F] dark:text-[#F4F5F7] focus:outline-none focus:ring-2 focus:ring-[#E0A800] dark:focus:ring-[#EAB308]"
              />
            </div>
            <div className="inline-flex p-0.5 rounded-lg bg-[#F5F6F8] dark:bg-[#111317] border border-[#DFE2E8] dark:border-[#2B303B]">
              {(['ALL', 'FLAGGED', 'PAID', 'REJECTED'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    statusFilter === f
                      ? 'bg-white dark:bg-[#1A1D24] text-[#181A1F] dark:text-[#F4F5F7] shadow-sm'
                      : 'text-[#525866] dark:text-[#9CA3AF] hover:text-[#181A1F] dark:hover:text-white'
                  }`}
                >
                  {f === 'ALL' ? 'All' : f === 'FLAGGED' ? 'Held' : f === 'PAID' ? 'Paid' : 'Rejected'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F6F8] dark:bg-[#14171D] border-b border-[#DFE2E8] dark:border-[#2B303B] text-[11px] font-semibold text-[#525866] dark:text-[#9CA3AF]">
                <th className="py-2.5 px-4">Supplier</th>
                <th className="py-2.5 px-4">Invoice #</th>
                <th className="py-2.5 px-4">Lang</th>
                <th className="py-2.5 px-4">PO Match</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE2E8] dark:divide-[#2B303B] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-[#525866] dark:text-[#9CA3AF]">
                    No invoices match this filter. Try scanning a bill in Scan &amp; Attack Lab.
                  </td>
                </tr>
              ) : (
                filtered.map((inv) => (
                  <tr
                    key={inv.id}
                    onClick={() => onSelectInvoice(inv)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectInvoice(inv);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`Inspect ${inv.supplierName} invoice ${inv.invoiceNumber}`}
                    className="hover:bg-[#FDF6DC]/40 dark:hover:bg-[#232730] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E0A800]"
                  >
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#181A1F] dark:text-[#F4F5F7]">{inv.supplierName}</p>
                      <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">
                        {inv.evaluation.flags.length > 0
                          ? inv.evaluation.flags.map((f) => f.code).join(', ')
                          : '6/6 policy checks passed'}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#181A1F] dark:text-[#F4F5F7] whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[#525866] dark:text-[#9CA3AF]">
                      {inv.language}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#525866] dark:text-[#9CA3AF] whitespace-nowrap">
                      {inv.matchedPoId ?? 'None'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      <MaskedValue blurred={blurred}>{formatINR(inv.totalPaise)}</MaskedValue>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={inv.status} labelOverride={getStatusLabel(inv.status)} />
                    </td>
                    <td className="py-3 px-4 text-xs text-[#525866] dark:text-[#9CA3AF] whitespace-nowrap tabular-nums">
                      {formatShortTime(inv.updatedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
