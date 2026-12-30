import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastItem } from '../types';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-18 md:bottom-5 right-3 left-3 sm:left-auto z-40 flex flex-col gap-2 max-w-sm w-auto sm:w-full pointer-events-none"
      role="region"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((t) => {
        const toneCls =
          t.tone === 'success'
            ? 'bg-[#181A1F] text-white border-[#166B31] dark:bg-[#1A1D24] dark:border-[#34C26B]'
            : t.tone === 'error'
              ? 'bg-[#B42318] text-white border-[#912018] dark:bg-[#2D1415] dark:text-[#FDECEC] dark:border-[#F97066]'
              : t.tone === 'warning'
                ? 'bg-[#FFF7ED] text-[#181A1F] border-[#C2410C] dark:bg-[#2E1B10] dark:text-[#F4F5F7] dark:border-[#FB923C]'
                : 'bg-[#181A1F] text-white border-[#2B303B]';

        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'error'
              ? XCircle
              : t.tone === 'warning'
                ? AlertTriangle
                : Info;

        return (
          <div
            key={t.id}
            className={`pointer-events-auto animate-fade-slide flex items-start gap-2.5 px-3.5 py-3 rounded-lg border shadow-lg ${toneCls}`}
          >
            <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug">{t.title}</p>
              {t.message && (
                <p className="text-xs opacity-90 mt-0.5 leading-snug">{t.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="p-0.5 rounded opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
