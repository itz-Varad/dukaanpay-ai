import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { AppLanguage, InvoiceRecord, Supplier, UserRole } from '../types';
import { formatINR, formatShortTime, maskAccount, maskUpi } from '../lib/money';
import { I18N } from '../lib/i18n';
import { SeverityBadge, StatusBadge } from './StatusBadge';
import { MaskedValue } from './MaskedValue';

interface ApprovalsTabProps {
  language: AppLanguage;
  role: UserRole;
  blurred: boolean;
  invoices: InvoiceRecord[];
  suppliers: Supplier[];
  onRequestApprove: (invoice: InvoiceRecord, reason: string, bankVerifiedByPhone: boolean) => void;
  onRejectInvoice: (invoiceId: string, reason: string) => void;
  onSimulatePennyDrop: (supplierId: string) => void;
}

export function ApprovalsTab({
  language,
  role,
  blurred,
  invoices,
  suppliers,
  onRequestApprove,
  onRejectInvoice,
  onSimulatePennyDrop,
}: ApprovalsTabProps) {
  const t = I18N[language];
  const [subTab, setSubTab] = useState<'queue' | 'suppliers'>('queue');
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [phoneChecks, setPhoneChecks] = useState<Record<string, boolean>>({});
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [openRejectId, setOpenRejectId] = useState<string | null>(null);
  const [pennyLoadingId, setPennyLoadingId] = useState<string | null>(null);

  const flaggedInvoices = invoices.filter((i) => i.status === 'FLAGGED');
  const isStaff = role === 'STAFF';

  const handlePennyDrop = (supplierId: string) => {
    setPennyLoadingId(supplierId);
    window.setTimeout(() => {
      onSimulatePennyDrop(supplierId);
      setPennyLoadingId(null);
    }, 650);
  };

  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Sub-tab header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B]">
          <button
            type="button"
            onClick={() => setSubTab('queue')}
            className={`px-4 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
              subTab === 'queue'
                ? 'bg-[#E0A800] text-[#181A1F] font-bold dark:bg-[#EAB308] dark:text-[#181A1F]'
                : 'text-[#525866] dark:text-[#9CA3AF] font-semibold hover:text-[#181A1F] dark:hover:text-white'
            }`}
          >
            Approval Queue ({flaggedInvoices.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('suppliers')}
            className={`px-4 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
              subTab === 'suppliers'
                ? 'bg-[#E0A800] text-[#181A1F] font-bold dark:bg-[#EAB308] dark:text-[#181A1F]'
                : 'text-[#525866] dark:text-[#9CA3AF] font-semibold hover:text-[#181A1F] dark:hover:text-white'
            }`}
          >
            Suppliers ({suppliers.length})
          </button>
        </div>
      </div>

      {/* Staff RBAC Lock Banner */}
      {isStaff && (
        <div
          role="alert"
          className="rounded-xl border border-[#C2410C] bg-[#FFF7ED] dark:bg-[#2E1B10] dark:border-[#FB923C] p-4 flex items-start gap-3"
        >
          <Lock className="w-5 h-5 text-[#C2410C] dark:text-[#FB923C] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold text-[#181A1F] dark:text-[#F4F5F7]">
              {t.ownerOnlyBanner}
            </p>
            <p className="text-xs text-[#C2410C] dark:text-[#FB923C] mt-0.5">
              Staff accounts can upload and scan bills, but cannot approve payments, override fraud flags, or view full supplier bank/UPI details.
            </p>
          </div>
        </div>
      )}

      {subTab === 'queue' ? (
        flaggedInvoices.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] p-10 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 mx-auto text-[#166B31] dark:text-[#34C26B]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold">Queue is clear</h3>
            <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">
              No invoices are currently held for review. Trigger a fraud or budget test in Scan &amp; Attack Lab to test owner review.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {flaggedInvoices.map((inv) => {
              const hasBankChange = inv.evaluation.flags.some((f) => f.code === 'BANK_CHANGED');
              const isCriticalRisk = inv.evaluation.flags.some(
                (f) =>
                  f.severity === 'CRITICAL' ||
                  f.code === 'BANK_CHANGED' ||
                  f.code === 'PROMPT_INJECTION' ||
                  f.code === 'DUPLICATE_INVOICE'
              );
              const reason = reasons[inv.id] ?? '';
              const phoneChecked = Boolean(phoneChecks[inv.id]);
              const canApprove =
                !isStaff &&
                reason.trim().length >= 5 &&
                (!hasBankChange || phoneChecked);

              return (
                <article
                  key={inv.id}
                  className={`rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] border-l-4 overflow-hidden ${
                    isCriticalRisk
                      ? 'border-l-[#B42318] dark:border-l-[#F97066]'
                      : 'border-l-[#C2410C] dark:border-l-[#FB923C]'
                  }`}
                >
                  <div
                    className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
                      isCriticalRisk
                        ? 'bg-[#FEF3F2]/60 dark:bg-[#2D1415]/60 border-[#FDA29B] dark:border-[#7A271A]'
                        : 'bg-[#FFF7ED]/60 dark:bg-[#2E1B10]/60 border-[#FDBA74] dark:border-[#7C2D12]'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-[#181A1F] dark:text-[#F4F5F7]">
                          {inv.supplierName}
                        </h3>
                        <StatusBadge status={inv.status} />
                      </div>
                      <p className="text-xs font-mono text-[#525866] dark:text-[#9CA3AF] mt-0.5">
                        {inv.id} · Bill #{inv.invoiceNumber} · {inv.language} · {formatShortTime(inv.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-[#525866] dark:text-[#9CA3AF]">Frozen Amount</p>
                      <p className="font-display text-xl font-bold tabular-nums text-[#181A1F] dark:text-[#F4F5F7]">
                        <MaskedValue blurred={blurred}>{formatINR(inv.totalPaise)}</MaskedValue>
                      </p>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    {/* Flags */}
                    <div className="space-y-2">
                      {inv.evaluation.flags.map((flag, i) => (
                        <div
                          key={flag.code + i}
                          className="rounded-lg border border-[#FDA29B] bg-[#FEF3F2] dark:bg-[#2D1415] dark:border-[#7A271A] p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                        >
                          <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-[#181A1F] dark:text-[#F4F5F7] flex items-center gap-1.5">
                              <ShieldAlert className="w-4 h-4 text-[#B42318] dark:text-[#F97066] shrink-0" aria-hidden="true" />
                              <span>{flag.title}</span>
                            </p>
                            <p className="text-xs text-[#525866] dark:text-[#DFE2E8] leading-relaxed">
                              {flag.explanation}
                            </p>
                            <p className="font-mono text-[11px] text-[#B42318] dark:text-[#F97066]">
                              {isStaff && flag.code === 'BANK_CHANGED'
                                ? 'BANK_CHANGED · Bank details hidden in Staff Mode'
                                : flag.evidence}
                            </p>
                          </div>
                          <SeverityBadge severity={flag.severity} />
                        </div>
                      ))}
                    </div>

                    {/* Owner Verification Form */}
                    <div className="rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] p-4 space-y-3">
                      {hasBankChange && (
                        <label className="flex items-start gap-2.5 text-xs font-medium text-[#181A1F] dark:text-[#F4F5F7] cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={isStaff}
                            checked={phoneChecked}
                            onChange={(e) =>
                              setPhoneChecks((prev) => ({ ...prev, [inv.id]: e.target.checked }))
                            }
                            className="mt-0.5 h-4 w-4 rounded accent-[#166B31]"
                          />
                          <span>
                            I verified the new bank details with the supplier by phone (updates supplier fingerprint and starts a 24-hour cooling-off window).
                          </span>
                        </label>
                      )}

                      <div>
                        <label
                          htmlFor={`reason-${inv.id}`}
                          className="block text-xs font-semibold text-[#181A1F] dark:text-[#F4F5F7] mb-1"
                        >
                          Owner review reason (min 5 characters)
                        </label>
                        <input
                          id={`reason-${inv.id}`}
                          type="text"
                          disabled={isStaff}
                          value={reason}
                          onChange={(e) =>
                            setReasons((prev) => ({ ...prev, [inv.id]: e.target.value }))
                          }
                          placeholder={
                            isStaff
                              ? 'Disabled in Staff Mode'
                              : 'e.g. Confirmed with Patil Medicals owner on registered mobile'
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#1A1D24] text-[#181A1F] dark:text-[#F4F5F7] focus:outline-none focus:ring-2 focus:ring-[#E0A800] dark:focus:ring-[#EAB308] disabled:opacity-60"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={!canApprove}
                          onClick={() => onRequestApprove(inv, reason.trim(), phoneChecked)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#166B31] text-white hover:bg-[#115426] dark:bg-[#34C26B] dark:text-[#111317] dark:hover:bg-[#28AD5C] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {isStaff ? (
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{t.approveAndPay}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isStaff}
                          onClick={() =>
                            setOpenRejectId((cur) => (cur === inv.id ? null : inv.id))
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#B42318] text-white hover:bg-[#912018] dark:bg-[#B42318] dark:text-white dark:hover:bg-[#912018] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.reject}</span>
                        </button>

                        {!isStaff && !canApprove && (
                          <span className="text-[11px] text-[#C2410C] dark:text-[#FB923C] flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            {hasBankChange && !phoneChecked
                              ? 'Tick phone verification & add reason to unlock'
                              : 'Enter review reason (5+ chars) to unlock'}
                          </span>
                        )}
                      </div>

                      {openRejectId === inv.id && !isStaff && (
                        <div className="pt-3 border-t border-[#DFE2E8] dark:border-[#2B303B] flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={rejectDrafts[inv.id] ?? ''}
                            onChange={(e) =>
                              setRejectDrafts((p) => ({ ...p, [inv.id]: e.target.value }))
                            }
                            placeholder="Reason for rejecting this bill…"
                            aria-label="Rejection reason"
                            className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#1A1D24]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const why = (rejectDrafts[inv.id] ?? '').trim() || 'Rejected by owner during review';
                              onRejectInvoice(inv.id, why);
                              setOpenRejectId(null);
                            }}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#B42318] text-white hover:bg-[#912018] cursor-pointer whitespace-nowrap"
                          >
                            Confirm Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Suppliers Sub-tab */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {suppliers.map((sup) => {
            const isCooling = sup.coolingOffUntil && new Date(sup.coolingOffUntil).getTime() > Date.now();
            return (
              <div
                key={sup.id}
                className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#166B31] dark:text-[#34C26B]" aria-hidden="true" />
                      <h3 className="font-display text-base font-bold">{sup.name}</h3>
                    </div>
                    <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-0.5 devanagari">
                      {sup.category} · {sup.aliases.slice(0, 2).join(', ')}
                    </p>
                  </div>
                  {isCooling ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#C2410C] bg-[#FFF7ED] text-[#C2410C] dark:bg-[#2E1B10] dark:text-[#FB923C] dark:border-[#7C2D12] text-[11px] font-semibold whitespace-nowrap">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      24h Cooling-Off
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#A6F4C5] bg-[#ECFDF3] text-[#166B31] dark:bg-[#10281B] dark:text-[#34C26B] dark:border-[#1F5135] text-[11px] font-semibold whitespace-nowrap">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      Verified
                    </span>
                  )}
                </div>

                <div className="rounded-lg bg-[#F5F6F8] dark:bg-[#111317] border border-[#DFE2E8] dark:border-[#2B303B] p-3 font-mono text-xs space-y-1">
                  {isStaff ? (
                    <p className="text-[#C2410C] dark:text-[#FB923C]">
                      Bank &amp; UPI details hidden in Staff Mode
                    </p>
                  ) : (
                    <MaskedValue blurred={blurred} className="w-full">
                      <p>A/C: {maskAccount(sup.accountNumber)} · IFSC: {sup.ifsc}</p>
                      <p>UPI: {maskUpi(sup.upiId)}</p>
                      <p className="text-[#525866] dark:text-[#9CA3AF]">GSTIN: {sup.gstin}</p>
                    </MaskedValue>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#525866] dark:text-[#9CA3AF] tabular-nums">
                    Last verified: {formatShortTime(sup.lastVerifiedAt)}
                  </span>
                  <button
                    type="button"
                    disabled={isStaff || pennyLoadingId === sup.id}
                    onClick={() => handlePennyDrop(sup.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#14171D] hover:border-[#E0A800] dark:hover:border-[#EAB308] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {pennyLoadingId === sup.id ? 'Verifying…' : 'Simulate Penny-Drop Verify'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
