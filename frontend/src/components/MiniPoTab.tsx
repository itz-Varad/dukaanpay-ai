import { useMemo, useState } from 'react';
import { CheckCircle2, MessageSquareText, Plus, AlertTriangle } from 'lucide-react';
import type { AppLanguage, MiniPO, Supplier } from '../types';
import { WHATSAPP_QUICK_FILLS } from '../lib/syntheticData';
import { parseWhatsAppMiniPO } from '../lib/whatsappParser';
import { formatINR, formatShortTime } from '../lib/money';
import { I18N } from '../lib/i18n';
import { MaskedValue } from './MaskedValue';

interface MiniPoTabProps {
  language: AppLanguage;
  suppliers: Supplier[];
  miniPOs: MiniPO[];
  blurred: boolean;
  onSaveMiniPO: (rawMessage: string) => void;
}

export function MiniPoTab({
  language,
  suppliers,
  miniPOs,
  blurred,
  onSaveMiniPO,
}: MiniPoTabProps) {
  const t = I18N[language];
  const [message, setMessage] = useState<string>(WHATSAPP_QUICK_FILLS.HI);

  const parsed = useMemo(() => parseWhatsAppMiniPO(message, suppliers), [message, suppliers]);

  const handleSave = () => {
    if (parsed.error) return;
    onSaveMiniPO(message);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-slide">
      {/* Left Card: WhatsApp Mini-PO Composer & Live Parser */}
      <section className="lg:col-span-5 rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <MessageSquareText className="w-4 h-4 text-[#181A1F] dark:text-[#EAB308]" aria-hidden="true" />
            <span>WhatsApp Mini-PO Composer</span>
          </h2>
          <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-1">
            Paste a quick shop order in English, Hindi, or Marathi. Saved orders immediately guard future invoices.
          </p>
        </div>

        {/* 3 quick-fill language pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#525866] dark:text-[#9CA3AF]">Quick fill:</span>
          {(['EN', 'HI', 'MR'] as AppLanguage[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setMessage(WHATSAPP_QUICK_FILLS[lang])}
              className="px-3 py-1 rounded-md text-xs font-semibold border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] hover:border-[#E0A800] dark:hover:border-[#EAB308] cursor-pointer"
            >
              {lang === 'EN' ? 'English' : lang === 'HI' ? 'हिन्दी' : 'मराठी'}
            </button>
          ))}
        </div>

        <div>
          <label
            htmlFor="whatsapp-po-textarea"
            className="block text-xs font-semibold text-[#181A1F] dark:text-[#F4F5F7] mb-1.5"
          >
            Editable WhatsApp Message
          </label>
          <textarea
            id="whatsapp-po-textarea"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] p-3 text-sm devanagari text-[#181A1F] dark:text-[#F4F5F7] focus:outline-none focus:ring-2 focus:ring-[#E0A800] dark:focus:ring-[#EAB308]"
          />
        </div>

        {/* Live Parser Preview */}
        <div className="rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#525866] dark:text-[#9CA3AF]">
              Live Parser Breakdown ({parsed.language})
            </span>
            {parsed.error ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] dark:text-[#FB923C]">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                Needs check
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#166B31] dark:text-[#34C26B]">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Ready
              </span>
            )}
          </div>

          {parsed.error ? (
            <p className="text-xs text-[#C2410C] dark:text-[#FB923C]">{parsed.error}</p>
          ) : (
            <>
              <div className="text-xs">
                <span className="text-[#525866] dark:text-[#9CA3AF]">Matched Supplier: </span>
                <span className="font-bold text-[#181A1F] dark:text-[#F4F5F7]">
                  {parsed.supplier?.name}
                </span>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[#525866] dark:text-[#9CA3AF] border-b border-[#DFE2E8] dark:border-[#2B303B]">
                    <th className="py-1 text-left">Item</th>
                    <th className="py-1 text-right">Qty × Rate</th>
                    <th className="py-1 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE2E8] dark:divide-[#232730]">
                  {parsed.items.map((it, i) => (
                    <tr key={i} className="devanagari">
                      <td className="py-1.5">{it.name}</td>
                      <td className="py-1.5 text-right tabular-nums whitespace-nowrap">
                        {it.qty} {it.unit} × {formatINR(it.ratePaise)}
                      </td>
                      <td className="py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatINR(it.totalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="pt-2 border-t border-[#DFE2E8] dark:border-[#2B303B] flex items-center justify-between">
                <span className="text-xs font-semibold">Integer-Paise PO Total</span>
                <span className="font-display text-lg font-bold tabular-nums text-[#166B31] dark:text-[#34C26B]">
                  {formatINR(parsed.totalPaise)}
                </span>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          disabled={Boolean(parsed.error)}
          onClick={handleSave}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold bg-[#E0A800] text-[#181A1F] hover:bg-[#C99600] dark:bg-[#EAB308] dark:text-[#181A1F] dark:hover:bg-[#CA9A04] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t.saveMiniPo}</span>
        </button>
      </section>

      {/* Right Card: Live Open / Matched Mini-PO Table */}
      <section className="lg:col-span-7 rounded-xl bg-white dark:bg-[#1A1D24] border border-[#DFE2E8] dark:border-[#2B303B] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFE2E8] dark:border-[#2B303B]">
          <h2 className="font-display text-base font-bold">
            Open &amp; Matched Mini-POs ({miniPOs.length})
          </h2>
          <p className="text-xs text-[#525866] dark:text-[#9CA3AF] mt-0.5">
            Every incoming invoice is compared against these orders with a ±2% tolerance.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F6F8] dark:bg-[#14171D] border-b border-[#DFE2E8] dark:border-[#2B303B] text-[11px] font-semibold text-[#525866] dark:text-[#9CA3AF]">
                <th className="py-2.5 px-4">PO ID</th>
                <th className="py-2.5 px-4">Supplier &amp; Order</th>
                <th className="py-2.5 px-4">Lang</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE2E8] dark:divide-[#2B303B] text-sm">
              {miniPOs.map((po) => (
                <tr key={po.id} className="hover:bg-[#F5F6F8]/60 dark:hover:bg-[#232730]/60">
                  <td className="py-3 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                    {po.id}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#181A1F] dark:text-[#F4F5F7]">{po.supplierName}</p>
                    <p className="text-xs text-[#525866] dark:text-[#9CA3AF] devanagari line-clamp-1">
                      {po.rawMessage}
                    </p>
                    <p className="text-[11px] text-[#525866] dark:text-[#9CA3AF] tabular-nums mt-0.5">
                      {formatShortTime(po.createdAt)}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-[#525866] dark:text-[#9CA3AF]">
                    {po.language}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                    <MaskedValue blurred={blurred}>{formatINR(po.totalPaise)}</MaskedValue>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold whitespace-nowrap ${
                        po.status === 'MATCHED'
                          ? 'bg-[#ECFDF3] text-[#166B31] border-[#A6F4C5] dark:bg-[#10281B] dark:text-[#34C26B] dark:border-[#1F5135]'
                          : 'bg-[#FDF6DC] text-[#6B4E00] border-[#E0A800]/40 dark:bg-[#2D2612] dark:text-[#FACC15] dark:border-[#EAB308]/40'
                      }`}
                    >
                      {po.status === 'MATCHED' ? 'Matched' : 'Open'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
