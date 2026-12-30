import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Zap,
} from 'lucide-react';
import type { AppLanguage, InvoiceRecord, UserRole } from '../types';
import { SCAN_LAB_SCENARIOS, type AttackScenario } from '../lib/syntheticData';
import { formatINR, maskAccount, maskUpi } from '../lib/money';
import { I18N } from '../lib/i18n';
import { SeverityBadge, StatusBadge } from './StatusBadge';

interface ScanLabTabProps {
  language: AppLanguage;
  role: UserRole;
  blurred: boolean;
  latestResult: InvoiceRecord | null;
  scanning: boolean;
  onRunScenario: (scenario: AttackScenario) => Promise<void>;
  onUploadFile: (file: File) => Promise<void>;
  onGoToApprovals: () => void;
}

export function ScanLabTab({
  language,
  role,
  blurred,
  latestResult,
  scanning,
  onRunScenario,
  onUploadFile,
  onGoToApprovals,
}: ScanLabTabProps) {
  const t = I18N[language];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [showInvoicePreview, setShowInvoicePreview] = useState(false);

  const previewBlurred = blurred && !showInvoicePreview;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await onUploadFile(files[0]);
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* 1-Click Live Attack & Multilingual Test Buttons */}
      <section className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#181A1F] dark:text-[#F4F5F7] flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#181A1F] dark:text-[#EAB308]" aria-hidden="true" />
              <span>1-Click Live Attack &amp; Multilingual Tests</span>
            </h2>
            <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-0.5">
              Every button executes the real extraction pipeline, 6 deterministic policy rules, and SHA-256 audit log.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {SCAN_LAB_SCENARIOS.map((sc) => {
            const btnStyle =
              sc.expectedKind === 'CLEAR'
                ? 'border-[#A6F4C5] hover:bg-[#ECFDF3] dark:border-[#1F5135] dark:hover:bg-[#10281B]'
                : sc.expectedKind === 'FRAUD'
                  ? 'border-[#FDA29B] hover:bg-[#FEF3F2] dark:border-[#7A271A] dark:hover:bg-[#2D1415]'
                  : 'border-[#FDBA74] hover:bg-[#FFF7ED] dark:border-[#7C2D12] dark:hover:bg-[#2E1B10]';
            const dotCls =
              sc.expectedKind === 'CLEAR'
                ? 'text-[#166B31] dark:text-[#34C26B]'
                : sc.expectedKind === 'FRAUD'
                  ? 'text-[#B42318] dark:text-[#F97066]'
                  : 'text-[#C2410C] dark:text-[#FB923C]';

            return (
              <button
                key={sc.id}
                type="button"
                disabled={scanning}
                onClick={() => onRunScenario(sc)}
                className={`text-left rounded-lg border bg-white dark:bg-[#14171D] p-3 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${btnStyle}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#181A1F] dark:text-[#F4F5F7]">
                    {sc.label}
                  </span>
                  <span className={`text-[11px] font-mono font-semibold ${dotCls}`}>
                    {sc.language}
                  </span>
                </div>
                <p className="text-[11px] text-[#525866] dark:text-[#9CA3AF] mt-1 devanagari leading-snug">
                  {sc.shortDesc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Split-Pane View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PANE: Upload + Visual Invoice Preview */}
        <section className="lg:col-span-5 space-y-4">
          {/* Drag-and-drop upload zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleFiles(e.dataTransfer.files);
            }}
            className={`relative rounded-xl border-2 border-dashed p-5 text-center transition-colors overflow-hidden ${
              dragActive
                ? 'border-[#E0A800] bg-[#FDF6DC] dark:border-[#EAB308] dark:bg-[#2D2612]'
                : 'border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#1A1D24] hover:border-[#E0A800] dark:hover:border-[#EAB308]'
            }`}
          >
            {scanning && (
              <div
                aria-hidden="true"
                className="animate-scan-sweep pointer-events-none absolute inset-x-0 top-0 h-1.5"
                style={{
                  background: 'linear-gradient(90deg, transparent, #E0A800, transparent)',
                  boxShadow: '0 0 18px rgba(224,168,0,0.75)',
                }}
              />
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.txt"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
              id="invoice-file-input"
            />
            <div className="flex flex-col items-center gap-2">
              {scanning ? (
                <Loader2 className="w-7 h-7 text-[#6B4E00] dark:text-[#EAB308] animate-spin" aria-hidden="true" />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#FDF6DC] dark:bg-[#2D2612] border border-[#E0A800]/40 dark:border-[#EAB308]/40 flex items-center justify-center">
                  <Upload className="w-5 h-5 text-[#6B4E00] dark:text-[#FACC15]" aria-hidden="true" />
                </div>
              )}
              <p className="font-display text-sm font-bold text-[#181A1F] dark:text-[#F4F5F7]">
                {scanning ? 'Scanning & verifying invoice…' : t.scanUploadTitle}
              </p>
              <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">
                Drag &amp; drop a bill here or choose a file. Uses Gemini 3.5 Flash Lite when configured, or built-in offline parser.
              </p>
              <button
                type="button"
                disabled={scanning}
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 px-4 py-2 rounded-lg text-xs font-bold bg-[#E0A800] text-[#181A1F] hover:bg-[#C99600] dark:bg-[#EAB308] dark:text-[#181A1F] dark:hover:bg-[#CA9A04] transition-colors cursor-pointer disabled:opacity-60"
              >
                Choose File
              </button>
            </div>
          </div>

          {/* Visual Invoice Sheet Preview */}
          <div className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] overflow-hidden">
            <div className="px-4 py-3 bg-[#F5F6F8] dark:bg-[#14171D] border-b border-[#DFE2E8] dark:border-[#2B303B] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[#525866] dark:text-[#9CA3AF] shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold truncate">
                  {latestResult ? latestResult.fileName : 'Invoice Preview Sheet'}
                </span>
              </div>
              {blurred && (
                <button
                  type="button"
                  onClick={() => setShowInvoicePreview((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#1A1D24] text-xs font-medium cursor-pointer shrink-0"
                >
                  {showInvoicePreview ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Show Invoice</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {!latestResult ? (
              <div className="p-8 text-center text-xs text-[#525866] dark:text-[#9CA3AF]">
                Select any 1-click test above or upload an invoice file to see the live document preview and policy gate verdict.
              </div>
            ) : (
              <div className="relative p-5 overflow-hidden">
                {scanning && (
                  <div
                    aria-hidden="true"
                    className="animate-scan-sweep pointer-events-none absolute inset-x-0 top-0 h-1.5 z-10"
                    style={{
                      background: 'linear-gradient(90deg, transparent, #E0A800, transparent)',
                      boxShadow: '0 0 18px rgba(224,168,0,0.75)',
                    }}
                  />
                )}
                <div
                  className={`relative rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#1A1D24] p-4 space-y-3 text-xs text-[#181A1F] dark:text-[#F4F5F7] devanagari ${
                    previewBlurred ? 'privacy-blur' : 'privacy-clear'
                  }`}
                >
                  <div className="px-2.5 py-1 rounded bg-[#FDF6DC] text-[#6B4E00] border border-[#E0A800]/40 dark:bg-[#2D2612] dark:text-[#FACC15] dark:border-[#EAB308]/40 text-[10px] font-mono font-semibold flex items-center justify-between">
                    <span>SYNTHETIC TAX INVOICE</span>
                    <span>SANDBOX PREVIEW</span>
                  </div>
                  <div className="flex items-start justify-between gap-2 border-b border-dashed border-[#DFE2E8] dark:border-[#2B303B] pb-2.5">
                    <div>
                      <p className="font-display text-base font-bold text-[#181A1F] dark:text-[#F4F5F7]">
                        {latestResult.extracted.supplierNameRaw || latestResult.supplierName}
                      </p>
                      <p className="font-mono text-[11px] text-[#525866] dark:text-[#9CA3AF]">
                        GSTIN: {latestResult.extracted.gstin || 'Not printed'}
                      </p>
                    </div>
                    <div className="text-right font-mono text-[11px]">
                      <p className="font-semibold">#{latestResult.invoiceNumber}</p>
                      <p className="text-[#525866] dark:text-[#9CA3AF]">
                        {latestResult.extracted.invoiceDate}
                      </p>
                    </div>
                  </div>

                  {latestResult.extracted.lineItems.length > 0 ? (
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="text-[#525866] dark:text-[#9CA3AF] border-b border-[#DFE2E8] dark:border-[#2B303B]">
                          <th className="py-1 text-left">Item</th>
                          <th className="py-1 text-right">Qty</th>
                          <th className="py-1 text-right">Rate</th>
                          <th className="py-1 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DFE2E8] dark:divide-[#232730]">
                        {latestResult.extracted.lineItems.map((it, idx) => (
                          <tr key={idx}>
                            <td className="py-1.5">{it.name}</td>
                            <td className="py-1.5 text-right tabular-nums">
                              {it.qty} {it.unit}
                            </td>
                            <td className="py-1.5 text-right font-mono tabular-nums">
                              {formatINR(it.ratePaise)}
                            </td>
                            <td className="py-1.5 text-right font-mono tabular-nums">
                              {formatINR(it.totalPaise)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#181A1F] dark:text-[#DFE2E8]">
                      {latestResult.extracted.rawText.slice(0, 500)}
                    </pre>
                  )}

                  <div className="pt-2 border-t border-[#DFE2E8] dark:border-[#2B303B] flex items-center justify-between">
                    <span className="font-semibold">Total Payable</span>
                    <span className="font-display text-base font-bold tabular-nums">
                      {latestResult.extracted.totalAmountRaw || formatINR(latestResult.totalPaise)}
                    </span>
                  </div>

                  {/* Bank / UPI Block */}
                  <div className="p-2.5 rounded bg-[#F5F6F8] dark:bg-[#111317] border border-[#DFE2E8] dark:border-[#2B303B] font-mono text-[11px] space-y-0.5">
                    {role === 'STAFF' ? (
                      <p className="text-[#C2410C] dark:text-[#FB923C]">
                        Bank &amp; UPI fields masked (Staff RBAC)
                      </p>
                    ) : (
                      <>
                        <p>
                          A/C: {latestResult.extracted.bankAccount || '—'} · IFSC:{' '}
                          {latestResult.extracted.ifsc || '—'}
                        </p>
                        <p>UPI: {latestResult.extracted.upiId || '—'}</p>
                      </>
                    )}
                  </div>

                  {/* Show suspicious footer note verbatim if present */}
                  {latestResult.extracted.rawText.match(/(टीप|नोट|Note|Footer)\s*:/i) && (
                    <div className="p-2 rounded bg-[#FEF3F2] dark:bg-[#2D1415] border border-[#FDA29B] dark:border-[#7A271A] text-[11px] text-[#B42318] dark:text-[#F97066]">
                      <span className="font-semibold">Document note (treated as untrusted data): </span>
                      {latestResult.extracted.rawText
                        .split('\n')
                        .filter((line) => /(टीप|नोट|Note|Footer)\s*:/i.test(line))
                        .join(' ')}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANE: Explicitly separated Block 1 (Untrusted AI/OCR) & Block 2 (Deterministic Policy Gate) */}
        <section className="lg:col-span-7 space-y-4">
          {!latestResult ? (
            <div className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] p-10 text-center space-y-2">
              <ShieldCheck className="w-8 h-8 mx-auto text-[#166B31] dark:text-[#34C26B]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold">Ready to inspect an invoice</h3>
              <p className="text-xs text-[#525866] dark:text-[#9CA3AF] max-w-md mx-auto">
                Trigger any attack scenario on top or upload a file on the left. Extraction and deterministic policy decisions stay strictly separated here.
              </p>
            </div>
          ) : (
            <>
              {/* BLOCK 1: Untrusted AI / OCR Extracted */}
              <div className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] overflow-hidden">
                <div className="px-5 py-3 bg-[#F5F6F8] dark:bg-[#14171D] border-b border-[#DFE2E8] dark:border-[#2B303B] flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#181A1F] dark:text-[#F4F5F7]">
                    Step 2 · AI / OCR Extracted (Untrusted Data)
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                    <span className="px-2 py-0.5 rounded border border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#1A1D24]">
                      {latestResult.extracted.extractorSource === 'gemini-3.5-flash-lite'
                        ? 'Gemini 3.5 Flash Lite'
                        : 'Offline Multilingual Parser'}
                    </span>
                    <span className="px-2 py-0.5 rounded border border-[#DFE2E8] dark:border-[#2B303B] bg-white dark:bg-[#1A1D24] font-mono tabular-nums">
                      Confidence: {Math.round(latestResult.extracted.confidence * 100)}%
                    </span>
                  </div>
                </div>

                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">Supplier (Canonical Match)</p>
                    <p className="font-semibold text-[#181A1F] dark:text-[#F4F5F7] mt-0.5">
                      {latestResult.extracted.canonicalSupplierName ?? 'Unregistered Vendor'}
                    </p>
                    {latestResult.extracted.aliasMatched && (
                      <p className="text-xs text-[#166B31] dark:text-[#34C26B] devanagari mt-0.5">
                        Alias matched: “{latestResult.extracted.aliasMatched}”
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">Normalized Amount</p>
                    <p className="font-display text-xl font-bold tabular-nums mt-0.5">
                      {blurred ? '••••••' : formatINR(latestResult.totalPaise)}
                    </p>
                    {latestResult.extracted.devanagariNormalized && (
                      <p className="text-xs text-[#166B31] dark:text-[#34C26B] devanagari mt-0.5">
                        {blurred
                          ? 'Devanagari digits normalized (hidden)'
                          : `Devanagari ${latestResult.extracted.totalAmountRaw} → ${formatINR(latestResult.totalPaise)}`}
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">Invoice # &amp; Cross-Check</p>
                    <p className="font-mono text-xs font-semibold mt-1">
                      #{latestResult.invoiceNumber} · Lang: {latestResult.language}
                    </p>
                    <p
                      className={`text-xs mt-0.5 font-medium ${
                        latestResult.extracted.ocrCrossCheckMatch
                          ? 'text-[#166B31] dark:text-[#34C26B]'
                          : 'text-[#B42318] dark:text-[#F97066]'
                      }`}
                    >
                      {latestResult.extracted.ocrCrossCheckMatch
                        ? 'OCR vs AI total match verified'
                        : 'OCR vs AI amount mismatch detected'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#525866] dark:text-[#9CA3AF]">Masked Bank / UPI</p>
                    {role === 'STAFF' ? (
                      <p className="text-xs font-medium text-[#C2410C] dark:text-[#FB923C] mt-1">
                        Hidden in Staff Mode (Owner Only)
                      </p>
                    ) : (
                      <div className="font-mono text-xs mt-1 space-y-0.5">
                        <p>
                          {latestResult.extracted.ifsc || '—'} · {maskAccount(latestResult.extracted.bankAccount)}
                        </p>
                        <p>{maskUpi(latestResult.extracted.upiId)}</p>
                      </div>
                    )}
                  </div>
                </div>

                {latestResult.extracted.extractionNote && (
                  <div className="px-5 py-2.5 bg-[#F5F6F8] dark:bg-[#14171D] border-t border-[#DFE2E8] dark:border-[#2B303B] text-[11px] text-[#525866] dark:text-[#9CA3AF]">
                    {latestResult.extracted.extractionNote}
                  </div>
                )}
              </div>

              {/* BLOCK 2: Deterministic Policy Gate Verdict */}
              <div className="rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] overflow-hidden">
                <div className="px-5 py-3 bg-[#F5F6F8] dark:bg-[#14171D] border-b border-[#DFE2E8] dark:border-[#2B303B] flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#181A1F] dark:text-[#F4F5F7]">
                    Step 4 · Deterministic Policy Gate Verdict
                  </h3>
                  <StatusBadge status={latestResult.status} />
                </div>

                <div className="p-5 space-y-4">
                  {/* Risk Flag Cards */}
                  {latestResult.evaluation.flags.length > 0 && (
                    <div className="space-y-2.5">
                      {latestResult.evaluation.flags.map((flag, idx) => (
                        <div
                          key={flag.code + idx}
                          className="rounded-lg border border-[#FDA29B] bg-[#FEF3F2] dark:bg-[#2D1415] dark:border-[#7A271A] p-3.5 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <ShieldAlert className="w-4 h-4 text-[#B42318] dark:text-[#F97066] shrink-0" aria-hidden="true" />
                              <span className="text-sm font-bold text-[#181A1F] dark:text-[#F4F5F7]">
                                {flag.title}
                              </span>
                            </div>
                            <SeverityBadge severity={flag.severity} />
                          </div>
                          <p className="text-xs text-[#525866] dark:text-[#DFE2E8] leading-relaxed">
                            {flag.explanation}
                          </p>
                          <p className="font-mono text-[11px] text-[#B42318] dark:text-[#F97066]">
                            {flag.code} · {flag.evidence}
                          </p>
                        </div>
                      ))}

                      <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-[#C2410C] dark:text-[#FB923C] flex items-center gap-1.5 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Payment frozen automatically — sent to Owner Approval Queue.</span>
                        </p>
                        <button
                          type="button"
                          onClick={onGoToApprovals}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FFF7ED] border border-[#C2410C] text-[#181A1F] hover:bg-[#FFEDD5] cursor-pointer"
                        >
                          Open Approval Queue
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Passed Checks */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#525866] dark:text-[#9CA3AF]">
                      Passed deterministic checks ({latestResult.evaluation.passedChecks.length})
                    </p>
                    <ul className="space-y-1.5">
                      {latestResult.evaluation.passedChecks.map((check, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-xs text-[#166B31] dark:text-[#34C26B]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                          <span>{check}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {latestResult.status === 'PAID' && latestResult.upiRef && (
                    <div className="p-3 rounded-lg bg-[#ECFDF3] dark:bg-[#10281B] border border-[#A6F4C5] dark:border-[#1F5135] text-xs text-[#166B31] dark:text-[#34C26B] font-medium">
                      Auto-paid in UPI sandbox mode · Ref:{' '}
                      <span className="font-mono font-bold">{latestResult.upiRef}</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
