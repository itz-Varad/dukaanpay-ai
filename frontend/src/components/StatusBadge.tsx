import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSearch,
  Inbox,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { InvoiceStatus, RiskSeverity } from '../types';

interface StatusBadgeProps {
  status: InvoiceStatus;
  labelOverride?: string;
}

export function StatusBadge({ status, labelOverride }: StatusBadgeProps) {
  const styles: Record<InvoiceStatus, { cls: string; label: string; Icon: typeof CheckCircle2 }> = {
    PAID: {
      cls: 'bg-[#ECFDF3] text-[#166B31] border-[#A6F4C5] dark:bg-[#10281B] dark:text-[#34C26B] dark:border-[#1F5135]',
      label: 'Paid (Sandbox)',
      Icon: CheckCircle2,
    },
    CLEAR: {
      cls: 'bg-[#ECFDF3] text-[#166B31] border-[#A6F4C5] dark:bg-[#10281B] dark:text-[#34C26B] dark:border-[#1F5135]',
      label: 'Cleared',
      Icon: CheckCircle2,
    },
    APPROVED: {
      cls: 'bg-[#ECFDF3] text-[#166B31] border-[#A6F4C5] dark:bg-[#10281B] dark:text-[#34C26B] dark:border-[#1F5135]',
      label: 'Approved',
      Icon: CheckCircle2,
    },
    FLAGGED: {
      cls: 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74] dark:bg-[#2E1B10] dark:text-[#FB923C] dark:border-[#7C2D12]',
      label: 'Held for Review',
      Icon: AlertTriangle,
    },
    PAYING: {
      cls: 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74] dark:bg-[#2E1B10] dark:text-[#FB923C] dark:border-[#7C2D12]',
      label: 'Paying',
      Icon: Send,
    },
    REJECTED: {
      cls: 'bg-[#FEF3F2] text-[#B42318] border-[#FDA29B] dark:bg-[#2D1415] dark:text-[#F97066] dark:border-[#7A271A]',
      label: 'Rejected',
      Icon: XCircle,
    },
    FAILED: {
      cls: 'bg-[#FEF3F2] text-[#B42318] border-[#FDA29B] dark:bg-[#2D1415] dark:text-[#F97066] dark:border-[#7A271A]',
      label: 'Failed',
      Icon: ShieldAlert,
    },
    RECEIVED: {
      cls: 'bg-[#F5F6F8] text-[#181A1F] border-[#DFE2E8] dark:bg-[#232730] dark:text-[#F4F5F7] dark:border-[#3A404E]',
      label: 'Received',
      Icon: Inbox,
    },
    EXTRACTED: {
      cls: 'bg-[#F5F6F8] text-[#181A1F] border-[#DFE2E8] dark:bg-[#232730] dark:text-[#F4F5F7] dark:border-[#3A404E]',
      label: 'Extracted',
      Icon: FileSearch,
    },
  };

  const { cls, label, Icon } = styles[status] ?? {
    cls: 'bg-[#F5F6F8] text-[#181A1F] border-[#DFE2E8]',
    label: status,
    Icon: Clock,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{labelOverride ?? label}</span>
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: RiskSeverity }) {
  if (severity === 'CRITICAL') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded border bg-[#FEF3F2] text-[#B42318] border-[#FDA29B] dark:bg-[#2D1415] dark:text-[#F97066] dark:border-[#7A271A] whitespace-nowrap shrink-0">
        <ShieldAlert className="w-3 h-3" aria-hidden="true" />
        Critical
      </span>
    );
  }
  if (severity === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded border bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74] dark:bg-[#2E1B10] dark:text-[#FB923C] dark:border-[#7C2D12] whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
        High Risk
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded border bg-[#FDF6DC] text-[#6B4E00] border-[#E0A800]/40 dark:bg-[#2D2612] dark:text-[#FACC15] dark:border-[#EAB308]/40 whitespace-nowrap shrink-0">
      <Clock className="w-3 h-3" aria-hidden="true" />
      {severity === 'MEDIUM' ? 'Review' : 'Low'}
    </span>
  );
}
