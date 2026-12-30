import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FlaskConical,
  Loader2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AppLanguage,
  AuditEntry,
  BenchmarkSummary,
  InvoiceRecord,
} from '../types';
import { verifyAuditChain } from '../lib/auditChain';
import { runBenchmarkSuite } from '../lib/riskEngine';
import { shortHash } from '../lib/sha256';
import { formatINR, formatShortTime } from '../lib/money';
import { I18N } from '../lib/i18n';
import { StatusBadge } from './StatusBadge';

interface ProofAuditTabProps {
  language: AppLanguage;
  auditLog: AuditEntry[];
  invoices: InvoiceRecord[];
  tamperSimulated: boolean;
  onSimulateTamper: () => void;
  onRestoreTamper: () => void;
  onExportCsv: () => void;
  onResetDemo: () => void;
  onNotify: (tone: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

export function ProofAuditTab({
  language,
  auditLog,
  invoices,
  tamperSimulated,
  onSimulateTamper,
  onRestoreTamper,
  onExportCsv,
  onResetDemo,
  onNotify,
}: ProofAuditTabProps) {
  const t = I18N[language];
  const [benchmark, setBenchmark] = useState<BenchmarkSummary | null>(null);
  const [runningBm, setRunningBm] = useState(false);
  const [datasetOpen, setDatasetOpen] = useState(false);

  const chainCheck = useMemo(() => verifyAuditChain(auditLog), [auditLog]);

  const handleRunBenchmark = () => {
    setRunningBm(true);
    window.setTimeout(() => {
      const result = runBenchmarkSuite();
      setBenchmark(result);
      setRunningBm(false);
      onNotify(
        result.falsePositives === 0 && result.faultsCaught === result.faultsTotal ? 'success' : 'warning',
        `Benchmark complete: ${result.faultsCaught}/${result.faultsTotal} faults caught`,
        `Clean passed: ${result.cleanPassed}/${result.cleanTotal} · False positives: ${result.falsePositives}`
      );
    }, 450);
  };

  const handleVerifyClick = () => {
    const res = verifyAuditChain(auditLog);
    if (res.valid) {
      onNotify('success', 'Hash Chain Intact', `Verified ${res.totalEntries} SHA-256 linked audit records.`);
    } else {
      onNotify('error', 'TAMPER DETECTED', res.reason ?? 'Audit ledger integrity broken.');
    }
  };

  const paidAndProcessed = invoices.filter((i) =>
    ['PAID', 'REJECTED', 'FAILED', 'APPROVED'].includes(i.status)
  );

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* 1. 18-Invoice EN/HI/MR Fault Benchmark */}
      <section className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFE2E8] dark:border-[#2B303B] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[#181A1F] dark:text-[#EAB308]" aria-hidden="true" />
              <span>18-Invoice Multilingual Fault Benchmark</span>
            </h2>
            <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-0.5">
              6 EN · 6 HI · 6 MR (6 clean bills + 12 injected fraud/policy faults run live through the deterministic engine).
            </p>
          </div>
          <button
            type="button"
            disabled={runningBm}
            onClick={handleRunBenchmark}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[#E0A800] text-[#181A1F] hover:bg-[#C99600] dark:bg-[#EAB308] dark:text-[#181A1F] dark:hover:bg-[#CA9A04] cursor-pointer disabled:opacity-60"
          >
            {runningBm ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{t.runBenchmark}</span>
          </button>
        </div>

        {!benchmark ? (
          <div className="p-8 text-center text-xs text-[#525866] dark:text-[#9CA3AF]">
            Click the button above to execute all 18 labeled EN, HI, and MR cases live in your browser.
          </div>
        ) : (
          <div className="p-5 space-y-5">
            {/* Summary KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-lg border border-[#A6F4C5] bg-[#ECFDF3] dark:bg-[#10281B] dark:border-[#1F5135] p-3.5">
                <p className="text-xs font-medium text-[#166B31] dark:text-[#34C26B]">Faults Caught</p>
                <p className="font-display text-2xl font-bold tabular-nums text-[#181A1F] dark:text-white mt-0.5">
                  {benchmark.faultsCaught}/{benchmark.faultsTotal}
                </p>
              </div>
              <div className="rounded-lg border border-[#A6F4C5] bg-[#ECFDF3] dark:bg-[#10281B] dark:border-[#1F5135] p-3.5">
                <p className="text-xs font-medium text-[#166B31] dark:text-[#34C26B]">Clean Passed</p>
                <p className="font-display text-2xl font-bold tabular-nums text-[#181A1F] dark:text-white mt-0.5">
                  {benchmark.cleanPassed}/{benchmark.cleanTotal}
                </p>
              </div>
              <div className="rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] p-3.5">
                <p className="text-xs font-medium text-[#525866] dark:text-[#9CA3AF]">False Positives</p>
                <p className="font-display text-2xl font-bold tabular-nums text-[#181A1F] dark:text-white mt-0.5">
                  {benchmark.falsePositives}
                </p>
              </div>
              <div className="rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] p-3.5">
                <p className="text-xs font-medium text-[#525866] dark:text-[#9CA3AF]">By Language</p>
                <p className="font-mono text-xs font-semibold text-[#181A1F] dark:text-[#F4F5F7] mt-2 tabular-nums">
                  EN {benchmark.byLanguage.EN.passed}/{benchmark.byLanguage.EN.total} · HI{' '}
                  {benchmark.byLanguage.HI.passed}/{benchmark.byLanguage.HI.total} · MR{' '}
                  {benchmark.byLanguage.MR.passed}/{benchmark.byLanguage.MR.total}
                </p>
              </div>
            </div>

            {/* Full Results Table */}
            <div className="overflow-x-auto border border-[#DFE2E8] dark:border-[#2B303B] rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F5F6F8] dark:bg-[#14171D] border-b border-[#DFE2E8] dark:border-[#2B303B] text-[11px] font-semibold text-[#525866] dark:text-[#9CA3AF]">
                    <th className="py-2 px-3">Case</th>
                    <th className="py-2 px-3">Lang</th>
                    <th className="py-2 px-3">Scenario</th>
                    <th className="py-2 px-3 text-right">Normalized</th>
                    <th className="py-2 px-3">Expected</th>
                    <th className="py-2 px-3">Detected Flags</th>
                    <th className="py-2 px-3">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE2E8] dark:divide-[#2B303B]">
                  {benchmark.results.map((r) => (
                    <tr key={r.testCase.id}>
                      <td className="py-2 px-3 font-mono whitespace-nowrap">{r.testCase.id}</td>
                      <td className="py-2 px-3 font-semibold">{r.testCase.language}</td>
                      <td className="py-2 px-3 devanagari">{r.testCase.label}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {r.normalizedPaise !== null ? formatINR(r.normalizedPaise) : '—'}
                      </td>
                      <td className="py-2 px-3 font-mono">{r.testCase.expectedVerdict}</td>
                      <td className="py-2 px-3 font-mono text-[11px]">
                        {r.detectedCodes.length > 0 ? r.detectedCodes.join(', ') : 'None (Clear)'}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${
                            r.passed
                              ? 'text-[#166B31] dark:text-[#34C26B]'
                              : 'text-[#B42318] dark:text-[#F97066]'
                          }`}
                        >
                          {r.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {r.passed ? 'Pass' : 'Fail'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 2. Tamper-Evident Audit Log */}
      <section className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFE2E8] dark:border-[#2B303B] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold">Tamper-Evident SHA-256 Audit Log</h2>
            <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-0.5">
              Each entry hashes previousHash + action + actor + timestamp + invoiceId + details.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleVerifyClick}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] hover:border-[#E0A800] dark:hover:border-[#EAB308] cursor-pointer"
            >
              {t.verifyIntegrity}
            </button>
            {tamperSimulated ? (
              <button
                type="button"
                onClick={onRestoreTamper}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#E0A800] text-[#181A1F] hover:bg-[#C99600] dark:bg-[#EAB308] dark:text-[#181A1F] dark:hover:bg-[#CA9A04] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restore Chain</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSimulateTamper}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#B42318] text-white hover:bg-[#912018] dark:bg-[#B42318] dark:text-white dark:hover:bg-[#912018] cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Simulate Tamper Test</span>
              </button>
            )}
          </div>
        </div>

        {/* Integrity Banner */}
        <div
          className={`px-5 py-3 border-b flex items-center gap-2 text-xs font-semibold ${
            chainCheck.valid
              ? 'bg-[#ECFDF3] text-[#166B31] border-[#A6F4C5] dark:bg-[#10281B] dark:text-[#34C26B] dark:border-[#1F5135]'
              : 'bg-[#FEF3F2] text-[#B42318] border-[#FDA29B] dark:bg-[#2D1415] dark:text-[#F97066] dark:border-[#7A271A]'
          }`}
        >
          {chainCheck.valid ? (
            <>
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hash Chain Intact · {chainCheck.totalEntries} verified sealed entries</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>TAMPER DETECTED · {chainCheck.reason}</span>
            </>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F5F6F8] dark:bg-[#14171D] border-b border-[#DFE2E8] dark:border-[#2B303B] text-[11px] font-semibold text-[#525866] dark:text-[#9CA3AF]">
                <th className="py-2 px-3">ID</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 px-3">Actor</th>
                <th className="py-2 px-3">Details</th>
                <th className="py-2 px-3">Prev → Hash</th>
                <th className="py-2 px-3">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE2E8] dark:divide-[#2B303B]">
              {[...auditLog].reverse().map((row) => {
                const isBroken = !chainCheck.valid && chainCheck.brokenAtIndex === row.index;
                return (
                  <tr
                    key={row.id}
                    className={
                      isBroken
                        ? 'bg-[#FEF3F2] dark:bg-[#2D1415] text-[#B42318] dark:text-[#F97066]'
                        : ''
                    }
                  >
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">{row.id}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold whitespace-nowrap">{row.action}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{row.actor}</td>
                    <td className="py-2.5 px-3 devanagari">{row.details}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                      {shortHash(row.previousHash, 8)} → {shortHash(row.hash, 10)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap tabular-nums text-[#525866] dark:text-[#9CA3AF]">
                      {formatShortTime(row.timestamp)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Payment Ledger with CSV Export & Reset */}
      <section className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFE2E8] dark:border-[#2B303B] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold">Payment Ledger</h2>
            <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-0.5">
              Download processed records as CSV or reset the sandbox back to its initial seed state.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#181A1F] text-white hover:bg-[#232730] dark:bg-[#EAB308] dark:text-[#181A1F] dark:hover:bg-[#CA9A04] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#111317] hover:bg-[#F5F6F8] dark:hover:bg-[#232730] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.resetDemo}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F5F6F8] dark:bg-[#14171D] border-b border-[#DFE2E8] dark:border-[#2B303B] text-[11px] font-semibold text-[#525866] dark:text-[#9CA3AF]">
                <th className="py-2 px-4">Invoice</th>
                <th className="py-2 px-4">Supplier</th>
                <th className="py-2 px-4 text-right">Amount</th>
                <th className="py-2 px-4">Status</th>
                <th className="py-2 px-4">UPI Sandbox Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE2E8] dark:divide-[#2B303B]">
              {paidAndProcessed.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#525866] dark:text-[#9CA3AF]">
                    No settled or rejected payments yet.
                  </td>
                </tr>
              ) : (
                paidAndProcessed.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2.5 px-4 font-mono">#{inv.invoiceNumber}</td>
                    <td className="py-2.5 px-4 font-semibold">{inv.supplierName}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {formatINR(inv.totalPaise)}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#525866] dark:text-[#9CA3AF]">
                      {inv.upiRef ?? inv.rejectedReason ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Dataset Card & Honest Limitations Accordion */}
      <section className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] overflow-hidden">
        <button
          type="button"
          aria-expanded={datasetOpen}
          onClick={() => setDatasetOpen((o) => !o)}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F5F6F8]/60 dark:hover:bg-[#232730]/60"
        >
          <div>
            <h2 className="font-display text-base font-bold">
              Dataset Card &amp; Honest Limitations
            </h2>
            <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-0.5">
              100% synthetic data provenance, zero real PII, and clear scope boundaries.
            </p>
          </div>
          {datasetOpen ? (
            <ChevronUp className="w-5 h-5 text-[#525866]" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[#525866]" aria-hidden="true" />
          )}
        </button>

        {datasetOpen && (
          <div className="px-5 pb-5 pt-2 border-t border-[#DFE2E8] dark:border-[#2B303B] text-xs leading-relaxed space-y-3 text-[#525866] dark:text-[#DFE2E8]">
            <div>
              <p className="font-semibold text-[#181A1F] dark:text-[#F4F5F7]">Data Source &amp; Privacy</p>
              <p className="mt-1">
                All 6 Pune-style suppliers, 6 WhatsApp Mini-POs, 8 attack lab scenarios, and 18 benchmark invoices are 100% synthetic and created solely for the INCURSION 2027 Hackathon (RP-1). Placeholder IFSCs (`TEST0001001`–`TEST0009999`), dummy UPI handles (`@demo`), and synthetic GSTINs (`27SYNTH...`) are used — zero real bank accounts, phone numbers, personal data, or live UPI rails.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#181A1F] dark:text-[#F4F5F7]">Explicit Limitations</p>
              <ul className="list-disc pl-5 mt-1 space-y-1">
                <li>
                  The 18-case synthetic benchmark is a deterministic policy regression suite on clean digital text — it is <strong>not</strong> proof of OCR accuracy on crumpled, skewed, low-light, or handwritten Indian shop bills captured on budget phones.
                </li>
                <li>
                  UPI settlement, penny-drop verification, and 24-hour cooling-off windows are sandbox simulations stored in browser localStorage.
                </li>
                <li>
                  Client-side Owner PIN (`2027`) and Staff RBAC demonstrate UX boundaries; production deployment requires server-verified sessions, hardware-backed auth, and bank-grade NPCI/account-aggregator integration.
                </li>
                <li>
                  When Gemini 3.5 Flash Lite is enabled via `GEMINI_API_KEY`, it is restricted strictly to literal field extraction — it never approves or executes payments.
                </li>
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
