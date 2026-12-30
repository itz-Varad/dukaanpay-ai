import { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { OWNER_DEMO_PIN } from '../lib/syntheticData';

interface LockScreenProps {
  reason: 'manual' | 'inactivity';
  onUnlock: () => void;
}

export function LockScreen({ reason, onUnlock }: LockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() === OWNER_DEMO_PIN) {
      setError(null);
      setPin('');
      onUnlock();
    } else {
      setError('Incorrect PIN. Use demo Owner PIN: 2027');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111317]/95 text-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-screen-title"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#1A1D24] border border-[#2B303B] p-6 space-y-5 text-center shadow-2xl">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#E0A800]/15 border border-[#EAB308]/35 flex items-center justify-center">
          <Lock className="w-6 h-6 text-[#EAB308]" aria-hidden="true" />
        </div>
        <div>
          <h2 id="lock-screen-title" className="font-display text-xl font-bold text-white">
            Counter Screen Locked
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            {reason === 'inactivity'
              ? 'Auto-locked after 2 minutes of inactivity to protect shop payment controls.'
              : 'Screen locked manually for counter-top privacy.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-left">
          <label htmlFor="unlock-pin" className="block text-xs font-medium text-[#C5CAD3]">
            Enter Owner PIN to unlock (demo: 2027)
          </label>
          <input
            id="unlock-pin"
            type="password"
            inputMode="numeric"
            autoFocus
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              if (error) setError(null);
            }}
            placeholder="••••"
            className="w-full px-3.5 py-2.5 text-center font-mono text-xl tracking-[0.4em] rounded-lg border border-[#2B303B] bg-[#111317] text-white focus:outline-none focus:ring-2 focus:ring-[#EAB308]"
          />
          {error && <p className="text-xs text-[#F97066]">{error}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#E0A800] hover:bg-[#C99600] dark:bg-[#EAB308] dark:hover:bg-[#CA9A04] text-[#181A1F] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Unlock Workspace</span>
          </button>
        </form>
      </div>
    </div>
  );
}
