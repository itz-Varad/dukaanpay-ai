import { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { InvoiceRecord, InvoiceStatus, UserRole } from '../types';
import { formatINR, formatShortTime, maskAccount, maskUpi } from '../lib/money';
import { shortHash } from '../lib/sha256';
import { SeverityBadge, StatusBadge } from './StatusBadge';
import { MaskedValue } from './MaskedValue';

interface InvoiceModalProps {
  invoice: InvoiceRecord | null;
  role: UserRole;
  blurred: boolean;
  onClose: () => void;
  onGoToApprovals: () => void;
}

function buildStepper(status: InvoiceStatus, isFlagged: boolean) {
  const base: Array<{ key: InvoiceStatus; label: string; state: 'done' | 'active' | 'pending' | 'error' }> = [
    { key: 'RECEIVED', label: 'Received', state: 'done' },
    { key: 'EXTRACTED', label: 'Extracted', state: 'done' },
  ];

  if (status === 'RECEIVED') {
    base[0].state = 'active';
    base[1].state = 'pending';
    base.push({ key: 'CLEAR', label: 'Policy Check', state: 'pending' });
    base.push({ key: 'PAID', label: 'Paid', state: 'pending' });
    return base;
  }

  if (status === 'FLAGGED') {
    base.push({ key: 'FLAGGED', label: 'Held (Flagged)', state: 'active' });
    base.push({ key: 'APPROVED', label: 'Owner Approval', state: 'pending' });
    base.push({ key: 'PAID', label: 'Paid (UPI)', state: 'pending' });
    return base;
  }

  if (status === 'REJECTED') {
    base.push({ key: 'FLAGGED', label: 'Held (Flagged)', state: 'done' });
    base.push({ key: 'REJECTED', label: 'Rejected', state: 'error' });
    return base;
  }

  if (status === 'FAILED') {
    base.push({ key: isFlagged ? 'FLAGGED' : 'CLEAR', label: isFlagged ? 'Flagged' : 'Cleared', state: 'done' });
    base.push({ key: 'PAYING', label: 'Paying', state: 'done' });
    base.push({ key: 'FAILED', label: 'Failed', state: 'error' });
    return base;
  }

  if (status === 'APPROVED') {
    base.push({ key: isFlagged ? 'FLAGGED' : 'CLEAR', label: isFlagged ? 'Flagged' : 'Cleared', state: 'done' });
    base.push({ key: 'APPROVED', label: 'Owner Approved', state: 'active' });
    base.push({ key: 'PAID', label: 'Paid (UPI)', state: 'pending' });
    return base;
  }

  if (status === 'PAYING') {
    base.push({ key: isFlagged ? 'FLAGGED' : 'CLEAR', label: isFlagged ? 'Flagged' : 'Cleared', state: 'done' });
    base.push({ key: 'PAYING', label: 'Paying (UPI)', state: 'active' });
    base.push({ key: 'PAID', label: 'Paid (UPI)', state: 'pending' });
    return base;
  }

  // PAID or CLEAR
  base.push({ key: isFlagged ? 'FLAGGED' : 'CLEAR', label: isFlagged ? 'Owner Approved' : 'Cleared', state: 'done' });
  base.push({ key: 'PAYING', label: 'Paying (UPI)', state: 'done' });
  base.push({ key: 'PAID', label: 'Paid', state: status === 'PAID' ? 'done' : 'pending' });
  return base;
}

export function InvoiceModal({
  invoice,
  role,
  blurred,
  onClose,
  onGoToApprovals,
}: InvoiceModalProps) {
  useEffect(() => {
    if (!invoice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const steps = buildStepper(invoice.status, invoice.evaluation.flags.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111317]/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inv-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 px-5 py-4 bg-white dark:bg-[#1A1D24] border-b border-[#DFE2E8] dark:border-[#2B303B] flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="inv-modal-title" className="font-display text-lg font-bold">
                {invoice.supplierName}
              </h2>
              <StatusBadge status={invoice.status} />
            </div>
            <p className="text-xs font-mono text-[#525866] dark:text-[#9CA3AF] mt-1">
              {invoice.id} · #{invoice.invoiceNumber} · {invoice.language} · SHA-256:{' '}
              {shortHash(invoice.fileHash, 14)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice details"
            className="p-1.5 rounded-md text-[#525866] hover:text-[#181A1F] dark:text-[#9CA3AF] dark:hover:text-white hover:bg-[#F5F6F8] dark:hover:bg-[#232730]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Dynamic Branching Status Stepper */}
          <div>
            <h3 className="text-xs font-semibold text-[#525866] dark:text-[#9CA3AF] mb-3">
              Payment Lifecycle
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {steps.map((s, idx) => {
                const Icon =
                  s.state === 'done'
                    ? CheckCircle2
                    : s.state === 'error'
                      ? XCircle
                      : s.state === 'active'
                        ? Clock
                        : Circle;
                const cls =
                  s.state === 'done'
                    ? 'bg-[#ECFDF3] text-[#166B31] border-[#A6F4C5] dark:bg-[#10281B] dark:text-[#34C26B] dark:border-[#1F5135]'
                    : s.state === 'error'
                      ? 'bg-[#FEF3F2] text-[#B42318] border-[#FDA29B] dark:bg-[#2D1415] dark:text-[#F97066] dark:border-[#7A271A]'
                      : s.state === 'active'
                        ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74] dark:bg-[#2E1B10] dark:text-[#FB923C] dark:border-[#7C2D12]'
                        : 'bg-[#F5F6F8] text-[#525866] border-[#DFE2E8] dark:bg-[#111317] dark:text-[#9CA3AF] dark:border-[#2B303B]';
                return (
                  <div key={s.label + idx} className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${cls}`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {s.label}
                    </span>
                    {idx < steps.length - 1 && (
                      <span className="text-[#9CA3AF] text-xs" aria-hidden="true">
                        →
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-lg bg-[#F5F6F8] dark:bg-[#111317] border border-[#DFE2E8] dark:border-[#2B303B]">
            <div>
              <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">Normalized Total</p>
              <p className="font-display text-xl font-bold tabular-nums mt-0.5">
                <MaskedValue blurred={blurred}>{formatINR(invoice.totalPaise)}</MaskedValue>
              </p>
              {invoice.extracted.devanagariNormalized && (
                <p className="text-[11px] text-[#166B31] dark:text-[#34C26B] mt-0.5">
                  Devanagari {invoice.extracted.totalAmountRaw} normalized
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">Matched Mini-PO</p>
              <p className="font-mono text-sm font-semibold mt-1">
                {invoice.matchedPoId ?? 'None'}
              </p>
              <p className="text-[11px] text-[#525866] dark:text-[#9CA3AF] mt-0.5">
                {invoice.extracted.extractorSource === 'gemini-3.5-flash-lite'
                  ? 'Gemini 3.5 Flash Lite'
                  : 'Offline Parser'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">Payment Destination</p>
              {role === 'STAFF' ? (
                <p className="text-xs font-medium text-[#C2410C] dark:text-[#FB923C] mt-1">
                  Hidden (Staff RBAC)
                </p>
              ) : (
                <div className="text-xs font-mono mt-1 space-y-0.5">
                  <MaskedValue blurred={blurred}>
                    <div>{invoice.extracted.ifsc || '—'} · {maskAccount(invoice.extracted.bankAccount)}</div>
                    <div>{maskUpi(invoice.extracted.upiId)}</div>
                  </MaskedValue>
                </div>
              )}
            </div>
          </div>

          {/* Risk Flags */}
          {invoice.evaluation.flags.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-display font-bold flex items-center gap-2 text-[#B42318] dark:text-[#F97066]">
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                <span>Policy Gate Flags ({invoice.evaluation.flags.length})</span>
              </h3>
              {invoice.evaluation.flags.map((flag, i) => (
                <div
                  key={flag.code + i}
                  className="p-3.5 rounded-lg border border-[#FDA29B] bg-[#FEF3F2] dark:bg-[#2D1415] dark:border-[#7A271A] space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#181A1F] dark:text-[#F4F5F7]">
                      {flag.title}
                    </p>
                    <SeverityBadge severity={flag.severity} />
                  </div>
                  <p className="text-xs text-[#525866] dark:text-[#DFE2E8] leading-relaxed">
                    {flag.explanation}
                  </p>
                  <p className="text-[11px] font-mono text-[#B42318] dark:text-[#F97066]">
                    {flag.evidence}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Rejected / Failed / Owner review note */}
          {(invoice.rejectedReason || invoice.failedReason || invoice.ownerReviewReason || invoice.upiRef) && (
            <div className="p-3.5 rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] text-xs space-y-1">
              {invoice.upiRef && (
                <p>
                  <span className="font-semibold">Simulated UPI Ref:</span>{' '}
                  <span className="font-mono">{invoice.upiRef}</span>
                </p>
              )}
              {invoice.ownerReviewReason && (
                <p>
                  <span className="font-semibold">Owner Approval Note:</span> {invoice.ownerReviewReason}
                </p>
              )}
              {invoice.rejectedReason && (
                <p className="text-[#B42318] dark:text-[#F97066]">
                  <span className="font-semibold">Rejection Reason:</span> {invoice.rejectedReason}
                </p>
              )}
              {invoice.failedReason && (
                <p className="text-[#B42318] dark:text-[#F97066]">
                  <span className="font-semibold">Failure Reason:</span> {invoice.failedReason}
                </p>
              )}
            </div>
          )}

          {/* Timeline */}
          <div>
            <h3 className="text-xs font-semibold text-[#525866] dark:text-[#9CA3AF] mb-2">
              State Transition History
            </h3>
            <div className="divide-y divide-[#DFE2E8] dark:divide-[#2B303B] border border-[#DFE2E8] dark:border-[#2B303B] rounded-lg">
              {invoice.statusHistory.map((h, i) => (
                <div key={i} className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono font-semibold">{h.status}</span>
                    <span className="text-[#525866] dark:text-[#9CA3AF]"> · {h.note}</span>
                  </div>
                  <span className="text-[#525866] dark:text-[#9CA3AF] tabular-nums">
                    {h.actor} · {formatShortTime(h.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DFE2E8] dark:border-[#2B303B]">
            {invoice.status === 'FLAGGED' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToApprovals();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-[#FFF7ED] border border-[#C2410C] text-[#181A1F] hover:bg-[#FFEDD5] cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                <span>Review in Approval Queue</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-[#DFE2E8] dark:border-[#2B303B] text-[#181A1F] dark:text-[#F4F5F7] hover:bg-[#F5F6F8] dark:hover:bg-[#232730] cursor-pointer"
            >
              Close (Esc)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
