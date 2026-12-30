import { useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { OWNER_DEMO_PIN } from '../lib/syntheticData';

interface PinModalProps {
  open: boolean;
  title: string;
  subtitle: string;
  confirmLabel?: string;
  onConfirm: (pin: string) => void;
  onCancel: () => void;
}

export function PinModal({
  open,
  title,
  subtitle,
  confirmLabel = 'Confirm with PIN',
  onConfirm,
  onCancel,
}: PinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPin('');
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() !== OWNER_DEMO_PIN) {
      setError('Invalid Owner PIN. Demo PIN is 2027.');
      return;
    }
    onConfirm(pin.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111317]/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
    >
      <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFE2E8] dark:border-[#2B303B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#166B31] dark:text-[#34C26B]" aria-hidden="true" />
            <h2 id="pin-modal-title" className="font-display text-base font-bold">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close PIN dialog"
            className="p-1 rounded-md text-[#525866] hover:text-[#181A1F] dark:text-[#9CA3AF] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-[#525866] dark:text-[#9CA3AF]">{subtitle}</p>
          <div>
            <label
              htmlFor="owner-pin-input"
              className="block text-xs font-semibold text-[#181A1F] dark:text-[#F4F5F7] mb-1.5"
            >
              Owner 4-Digit PIN (demo: 2027)
            </label>
            <input
              id="owner-pin-input"
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(null);
              }}
              placeholder="••••"
              className="w-full px-3.5 py-2.5 text-center font-mono text-xl tracking-[0.4em] rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] text-[#181A1F] dark:text-[#F4F5F7] focus:outline-none focus:ring-2 focus:ring-[#E0A800] dark:focus:ring-[#EAB308]"
            />
            {error && (
              <p className="text-xs font-medium text-[#B42318] dark:text-[#F97066] mt-1.5">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-[#DFE2E8] dark:border-[#2B303B] text-[#181A1F] dark:text-[#F4F5F7] hover:bg-[#F5F6F8] dark:hover:bg-[#232730] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#166B31] text-white hover:bg-[#115426] dark:bg-[#34C26B] dark:text-[#111317] dark:hover:bg-[#28AD5C] cursor-pointer"
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
