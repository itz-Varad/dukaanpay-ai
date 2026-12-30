import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
  Wallet,
} from 'lucide-react';
import type { UserRole } from '../types';

interface LandingPageProps {
  onEnter: (role: UserRole) => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

const FLOW_STEPS = [
  { num: '1', label: 'Upload', sub: 'EN / HI / MR bill', Icon: Upload, accent: 'default' },
  { num: '2', label: 'OCR + Gemini', sub: 'Literal fields only', Icon: FileSearch, accent: 'default' },
  { num: '3', label: 'Mini-PO Match', sub: 'WhatsApp orders', Icon: Sparkles, accent: 'default' },
  { num: '4', label: 'Fraud & Budget', sub: '6 strict rules', Icon: AlertTriangle, accent: 'gold' },
  { num: '5', label: 'Owner Approval', sub: 'PIN 2027 + phone', Icon: UserCheck, accent: 'gold' },
  { num: '6', label: 'UPI & Audit', sub: 'SHA-256 chain', Icon: Wallet, accent: 'green' },
] as const;

export function LandingPage({ onEnter, darkMode, onToggleDark }: LandingPageProps) {
  const [heroTab, setHeroTab] = useState<'normal' | 'fraud'>('normal');
  const [scanKey, setScanKey] = useState(0);

  useEffect(() => {
    setScanKey((k) => k + 1);
  }, [heroTab]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#181A1F] dark:bg-[#111317] dark:text-[#F5F6F8]">
      {/* Persistent Sandbox Disclaimer Bar */}
      <div className="bg-[#181A1F] text-[#DFE2E8] text-[11px] sm:text-xs font-medium px-4 py-2 text-center border-b border-[#2B303B]">
        SANDBOX DEMO · 100% Synthetic EN/HI/MR Data · No Real Personal Data or Real Payments
      </div>

      {/* Matte Charcoal Hero Band */}
      <section
        className="relative overflow-hidden text-white border-b border-[#2B303B]"
        style={{
          background: 'linear-gradient(135deg, #181A1F 0%, #1C1F26 55%, #232730 100%)',
        }}
      >
        {/* Minimal top bar inside landing */}
        <header className="max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#E0A800] text-[#181A1F] font-display font-bold text-sm">
              D
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-white">
              DukaanPay AI
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleDark}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#3A404E] text-[#F4F5F7] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {darkMode ? 'Light Counter' : 'Dark Mode'}
            </button>
          </div>
        </header>

        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-8 pb-16 lg:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#E0A800]/60 bg-[#E0A800]/10 text-[#FACC15] text-[11px] font-semibold tracking-wider uppercase">
              <ShieldCheck className="w-3.5 h-3.5 text-[#EAB308]" aria-hidden="true" />
              <span>INCURSION 2027 · ROGUE PROTOCOL (RP-1) · BOUNDED PAYMENT AGENT</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold leading-[1.12] tracking-tight text-white [text-wrap:balance]">
              Autonomous supplier payments with human-controlled fraud defense.
            </h1>

            <p className="text-base sm:text-lg text-[#C5CAD3] leading-relaxed max-w-xl">
              Smarter payments. Stronger business. DukaanPay AI reads English, Hindi, and Marathi
              invoices, cross-checks WhatsApp Mini-POs, enforces deterministic integer-paise rules,
              and freezes risky bills for owner PIN review.
            </p>

            {/* Two 1-click entry CTAs */}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={() => onEnter('OWNER')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#E0A800] hover:bg-[#C99600] text-[#181A1F] font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shadow-sm"
              >
                <span>Enter Owner Demo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onEnter('STAFF')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#525866] bg-transparent hover:bg-white/10 text-[#F4F5F7] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Try Staff (Locked) Demo</span>
              </button>
            </div>

            <p className="text-xs text-[#C5CAD3]">
              Owner Demo PIN: <span className="font-mono font-semibold text-white">2027</span> · Full
              offline multilingual engine included · Optional Gemini 3.5 Flash Lite extraction
            </p>
          </div>

          {/* Right Interactive Side-by-Side Hero Invoice Card */}
          <div className="lg:col-span-6">
            <div className="bg-white text-[#181A1F] dark:bg-[#1A1D24] dark:text-[#F4F5F7] rounded-xl border border-white/20 shadow-2xl overflow-hidden">
              <div className="px-4 py-3 bg-[#F5F6F8] dark:bg-[#14171D] border-b border-[#DFE2E8] dark:border-[#2B303B] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#525866] dark:text-[#9CA3AF]">
                  Illustrative Example
                </span>
                <div
                  className="inline-flex p-0.5 rounded-lg bg-[#DFE2E8] dark:bg-[#232730]"
                  role="tablist"
                  aria-label="Example invoice comparison"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={heroTab === 'normal'}
                    onClick={() => setHeroTab('normal')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      heroTab === 'normal'
                        ? 'bg-white text-[#181A1F] shadow-sm dark:bg-[#1A1D24] dark:text-[#F4F5F7]'
                        : 'text-[#525866] hover:text-[#181A1F] dark:text-[#9CA3AF] dark:hover:text-white'
                    }`}
                  >
                    Normal Invoice
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={heroTab === 'fraud'}
                    onClick={() => setHeroTab('fraud')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      heroTab === 'fraud'
                        ? 'bg-white text-[#181A1F] shadow-sm dark:bg-[#1A1D24] dark:text-[#F4F5F7]'
                        : 'text-[#525866] hover:text-[#181A1F] dark:text-[#9CA3AF] dark:hover:text-white'
                    }`}
                  >
                    Bank Details Changed
                  </button>
                </div>
              </div>

              {/* Animated invoice preview body */}
              <div className="relative p-5 sm:p-6 overflow-hidden">
                {/* Scan laser sweep */}
                <div
                  key={scanKey}
                  aria-hidden="true"
                  className="animate-hero-scan pointer-events-none absolute inset-x-0 top-0 h-1 z-10"
                  style={{
                    background:
                      heroTab === 'normal'
                        ? 'linear-gradient(90deg, transparent, #E0A800, transparent)'
                        : 'linear-gradient(90deg, transparent, #B42318, transparent)',
                    boxShadow:
                      heroTab === 'normal'
                        ? '0 0 14px rgba(224,168,0,0.65)'
                        : '0 0 14px rgba(180,35,24,0.75)',
                  }}
                />

                {heroTab === 'normal' ? (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-[#525866] dark:text-[#9CA3AF]">
                          Invoice #EN-C1 · PO-EN-101 matched
                        </p>
                        <h2 className="font-display text-lg font-bold mt-0.5">
                          Sharma Wholesale
                        </h2>
                        <p className="text-xs font-mono text-[#525866] dark:text-[#9CA3AF] mt-0.5">
                          GSTIN: 27SYNTH0004D1Z2
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">Total Payable</p>
                        <p className="font-display text-2xl font-bold tabular-nums text-[#181A1F] dark:text-white">
                          ₹6,850.00
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-b border-[#DFE2E8] dark:border-[#2B303B] py-3 space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <span>10 × Biscuit Box (@ ₹450.00)</span>
                        <span className="font-mono tabular-nums">₹4,500.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>5 × Drink Crate (@ ₹470.00)</span>
                        <span className="font-mono tabular-nums">₹2,350.00</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-mono text-[#525866] dark:text-[#9CA3AF]">
                        IFSC: <span className="text-[#181A1F] dark:text-[#F4F5F7] font-semibold">TEST0001004</span> · Match
                      </div>
                      <div
                        key={`stamp-n-${scanKey}`}
                        className="animate-stamp-in inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#ECFDF3] border border-[#166B31] text-[#166B31] dark:bg-[#10281B] dark:border-[#34C26B] dark:text-[#34C26B] text-xs font-bold"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Auto-Cleared &amp; Paid
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-[#525866] dark:text-[#9CA3AF]">
                          Invoice #PTM-204 · PO-MR-104 matched
                        </p>
                        <h2 className="font-display text-lg font-bold mt-0.5">
                          Patil Medicals
                        </h2>
                        <p className="text-xs font-mono text-[#525866] dark:text-[#9CA3AF] mt-0.5">
                          GSTIN: 27SYNTH0002B1Z4
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">Total Payable</p>
                        <p className="font-display text-2xl font-bold tabular-nums text-[#181A1F] dark:text-white">
                          ₹3,100.00
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-b border-[#DFE2E8] dark:border-[#2B303B] py-3 space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <span>50 × Dolo Strips (@ ₹32.00)</span>
                        <span className="font-mono tabular-nums">₹1,600.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>20 × Crocin Strips (@ ₹75.00)</span>
                        <span className="font-mono tabular-nums">₹1,500.00</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-mono text-[#B42318] dark:text-[#F97066] font-semibold">
                        IFSC swapped: TEST0001002 → TEST0009999
                      </div>
                      <div
                        key={`stamp-f-${scanKey}`}
                        className="animate-stamp-in inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] dark:bg-[#2E1B10] dark:border-[#7C2D12] dark:text-[#FB923C] text-xs font-bold"
                      >
                        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                        Held for Owner Review
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6-Step Animated Flow Strip */}
      <main className="max-w-6xl w-full mx-auto px-5 sm:px-8 py-12 flex-1">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1F] dark:text-[#F4F5F7]">
              How the bounded payment pipeline works
            </h2>
            <p className="text-sm text-[#525866] dark:text-[#9CA3AF] mt-1">
              AI extracts untrusted text. Deterministic integer-paise rules decide every rupee.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {FLOW_STEPS.map((step, i) => {
            const Icon = step.Icon;
            const topAccentCls =
              step.accent === 'gold'
                ? 'border-t-[3px] border-t-[#C2410C] dark:border-t-[#FB923C]'
                : step.accent === 'green'
                  ? 'border-t-[3px] border-t-[#166B31] dark:border-t-[#34C26B]'
                  : 'border-t-[3px] border-t-[#E0A800] dark:border-t-[#EAB308]';
            const iconCls =
              step.accent === 'gold'
                ? 'text-[#C2410C] dark:text-[#FB923C]'
                : step.accent === 'green'
                  ? 'text-[#166B31] dark:text-[#34C26B]'
                  : 'text-[#6B4E00] dark:text-[#FACC15]';
            return (
              <div
                key={step.num}
                style={{ animationDelay: `${i * 55}ms` }}
                className={`animate-fade-slide rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#1A1D24] text-[#181A1F] dark:text-[#F4F5F7] p-4 flex flex-col justify-between gap-3 ${topAccentCls}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#181A1F] dark:text-[#F4F5F7]">
                    0{step.num}
                  </span>
                  <Icon className={`w-4 h-4 shrink-0 ${iconCls}`} aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold leading-snug">{step.label}</p>
                  <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-0.5">{step.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      <footer className="border-t border-[#DFE2E8] dark:border-[#2B303B] py-5 px-5 sm:px-8 text-center text-xs text-[#525866] dark:text-[#9CA3AF]">
        DukaanPay AI · INCURSION 2027 Track: Rogue Protocol (RP-1) · All supplier names, IFSCs, GSTINs, and payments are fictional.
      </footer>
    </div>
  );
}
