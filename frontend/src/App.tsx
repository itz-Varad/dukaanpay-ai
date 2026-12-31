import { backendEnabled, payViaBackend } from './lib/backend';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Eye,
  EyeOff,
  FileScan,
  Home,
  LayoutDashboard,
  Lock,
  MessageSquareText,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type {
  AppLanguage,
  AppTab,
  AuditEntry,
  ExtractedInvoiceData,
  InvoiceRecord,
  MiniPO,
  Supplier,
  ToastItem,
  UserRole,
} from './types';
import {
  createSeedBundle,
  evaluateDeterministicPolicy,
  parseInvoiceTextOffline,
} from './lib/riskEngine';
import { appendAuditEntry } from './lib/auditChain';
import { fingerprintBank, fingerprintUpi, sha256Hex } from './lib/sha256';
import { formatINR, parseRupeesToPaise, containsDevanagariDigits } from './lib/money';
import { buildMiniPOFromParsed, detectLanguage, matchSupplierByAlias, parseWhatsAppMiniPO } from './lib/whatsappParser';
import { I18N } from './lib/i18n';
import type { AttackScenario } from './lib/syntheticData';
import { LandingPage } from './components/LandingPage';
import { OverviewTab } from './components/OverviewTab';
import { ScanLabTab } from './components/ScanLabTab';
import { ApprovalsTab } from './components/ApprovalsTab';
import { MiniPoTab } from './components/MiniPoTab';
import { ProofAuditTab } from './components/ProofAuditTab';
import { InvoiceModal } from './components/InvoiceModal';
import { PinModal } from './components/PinModal';
import { LockScreen } from './components/LockScreen';
import { ToastContainer } from './components/ToastContainer';

const STORAGE_KEY = 'dukaanpay_ai_state_v1';
const INACTIVITY_MS = 2 * 60 * 1000; // 2 minutes

interface PersistedState {
  suppliers: Supplier[];
  pos: MiniPO[];
  invoices: InvoiceRecord[];
  auditLog: AuditEntry[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (
        Array.isArray(parsed.suppliers) &&
        Array.isArray(parsed.pos) &&
        Array.isArray(parsed.invoices) &&
        Array.isArray(parsed.auditLog) &&
        parsed.suppliers.length > 0
      ) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed bundle
  }
  return createSeedBundle();
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function makeUpiRef(): string {
  const num = Math.floor(10000000 + Math.random() * 89999999);
  return `UPI-SBX-${num}`;
}

export default function App() {
  const initialAutostart = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      return false;
    }
  }, []);

  const [inWorkspace, setInWorkspace] = useState<boolean>(initialAutostart);
  const [role, setRole] = useState<UserRole>('OWNER');
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [language, setLanguage] = useState<AppLanguage>('EN');
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // Counter-top privacy UX (default ON)
  const [privacyBlur, setPrivacyBlur] = useState<boolean>(true);
  const [revealSeconds, setRevealSeconds] = useState<number>(0);

  // Lock Screen (manual or 2-min inactivity)
  const [locked, setLocked] = useState<boolean>(false);
  const [lockReason, setLockReason] = useState<'manual' | 'inactivity'>('manual');
  const inactivityRef = useRef<number | null>(null);

  // Core state persisted in localStorage
  const [store, setStore] = useState<PersistedState>(() => loadInitialState());
  const [tamperBackup, setTamperBackup] = useState<AuditEntry[] | null>(null);

  // UI state
  const [latestScan, setLatestScan] = useState<InvoiceRecord | null>(null);
  const [scanning, setScanning] = useState<boolean>(false);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [pendingApproval, setPendingApproval] = useState<{
    invoice: InvoiceRecord;
    reason: string;
    bankVerifiedByPhone: boolean;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const t = I18N[language];
  const effectiveBlurred = privacyBlur && revealSeconds === 0;

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Persist core state (only when not showing a simulated tamper)
  useEffect(() => {
    if (tamperBackup !== null) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors
    }
  }, [store, tamperBackup]);

  // 10-second reveal countdown
  useEffect(() => {
    if (revealSeconds <= 0) return;
    const id = window.setInterval(() => {
      setRevealSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [revealSeconds]);

  // 2-minute inactivity auto-lock inside workspace
  useEffect(() => {
    if (!inWorkspace || locked) return;
    const resetTimer = () => {
      if (inactivityRef.current) window.clearTimeout(inactivityRef.current);
      inactivityRef.current = window.setTimeout(() => {
        setLockReason('inactivity');
        setLocked(true);
      }, INACTIVITY_MS);
    };
    resetTimer();
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      if (inactivityRef.current) window.clearTimeout(inactivityRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [inWorkspace, locked]);

  const notify = useCallback(
    (tone: ToastItem['tone'], title: string, message?: string) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-1), { id, tone, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const weeklyPaidPaise = useMemo(() => {
    return store.invoices
      .filter((i) => i.status === 'PAID')
      .reduce((sum, i) => sum + i.totalPaise, 0);
  }, [store.invoices]);

  const heldCount = useMemo(
    () => store.invoices.filter((i) => i.status === 'FLAGGED').length,
    [store.invoices]
  );

  // Process an extracted invoice through deterministic policy gate and update state
  const commitInvoicePipeline = useCallback(
    (
      extracted: ExtractedInvoiceData,
      fileName: string,
      fileHash: string,
      options?: { seedPriorEnC1First?: boolean }
    ) => {
      const now = new Date().toISOString();
      const prev = store;

      let baseInvoices = prev.invoices;
      let baseAudit = tamperBackup ?? prev.auditLog;
      if (tamperBackup) setTamperBackup(null);

      // For the "Duplicate Bill (EN)" attack button, ensure #EN-C1 exists first so duplicate always demonstrates
      if (
        options?.seedPriorEnC1First &&
        !baseInvoices.some((inv) => inv.invoiceNumber === 'EN-C1' && inv.supplierId === 'sup-sharma')
      ) {
        const priorText = `Supplier: Sharma Wholesale\nInvoice No: EN-C1\nTotal Payable: ₹6,850.00\nBank A/C: 990000000404\nIFSC: TEST0001004\nUPI: sharma.ws@demo`;
        const priorExt = parseInvoiceTextOffline(priorText, 'sharma_wholesale_INV-EN-C1.txt', prev.suppliers);
        const priorHash = sha256Hex(priorText);
        const priorEval = evaluateDeterministicPolicy({
          extracted: priorExt,
          fileHash: priorHash,
          suppliers: prev.suppliers,
          miniPOs: prev.pos,
          existingInvoices: baseInvoices,
          weeklyPaidPaise: baseInvoices
            .filter((i) => i.status === 'PAID')
            .reduce((s, i) => s + i.totalPaise, 0),
        });
        const priorInv: InvoiceRecord = {
          id: `INV-PRIOR-${Date.now().toString().slice(-4)}`,
          fileName: 'sharma_wholesale_INV-EN-C1.txt',
          fileHash: priorHash,
          createdAt: now,
          updatedAt: now,
          status: 'PAID',
          language: 'EN',
          supplierId: 'sup-sharma',
          supplierName: 'Sharma Wholesale',
          invoiceNumber: 'EN-C1',
          totalPaise: 685000,
          matchedPoId: 'PO-EN-101',
          extracted: priorExt,
          evaluation: priorEval,
          upiRef: 'UPI-SBX-77120491',
          paidAt: now,
          statusHistory: [
            { status: 'RECEIVED', timestamp: now, note: 'Prior clean invoice received', actor: 'System' },
            { status: 'PAID', timestamp: now, note: 'Auto-paid prior bill #EN-C1', actor: 'UPI Sandbox' },
          ],
        };
        baseInvoices = [priorInv, ...baseInvoices];
        baseAudit = appendAuditEntry(baseAudit, {
          action: 'PAYMENT_PAID',
          actor: 'UPI Sandbox',
          invoiceId: priorInv.id,
          details: 'Seeded prior clean bill #EN-C1 (₹6,850.00) for duplicate test',
          timestamp: now,
        });
      }

      const currentWeeklyPaid = baseInvoices
        .filter((i) => i.status === 'PAID')
        .reduce((s, i) => s + i.totalPaise, 0);

      const evaluation = evaluateDeterministicPolicy({
        extracted,
        fileHash,
        suppliers: prev.suppliers,
        miniPOs: prev.pos,
        existingInvoices: baseInvoices,
        weeklyPaidPaise: currentWeeklyPaid,
      });

      const invId = `INV-${String(baseInvoices.length + 1).padStart(3, '0')}`;
      const isClear = evaluation.verdict === 'CLEAR';
      const upiRef = isClear ? makeUpiRef() : null;
      const totalPaise = extracted.totalPaise ?? 0;

      const record: InvoiceRecord = {
        id: invId,
        fileName,
        fileHash,
        createdAt: now,
        updatedAt: now,
        status: isClear ? 'PAID' : 'FLAGGED',
        language: extracted.language,
        supplierId: extracted.canonicalSupplierId,
        supplierName: extracted.canonicalSupplierName ?? (extracted.supplierNameRaw || 'Unknown Vendor'),
        invoiceNumber: extracted.invoiceNumber,
        totalPaise,
        matchedPoId: evaluation.matchedPoId,
        extracted,
        evaluation,
        upiRef,
        paidAt: isClear ? now : null,
        statusHistory: isClear
          ? [
              { status: 'RECEIVED', timestamp: now, note: `Uploaded ${fileName}`, actor: role },
              { status: 'EXTRACTED', timestamp: now, note: extracted.extractorSource, actor: 'Extractor' },
              { status: 'CLEAR', timestamp: now, note: 'All 6 deterministic policy checks passed', actor: 'Policy Gate' },
              { status: 'PAYING', timestamp: now, note: 'Dispatched simulated UPI transfer', actor: 'Payment Agent' },
              { status: 'PAID', timestamp: now, note: `Settled ref ${upiRef}`, actor: 'UPI Sandbox' },
            ]
          : [
              { status: 'RECEIVED', timestamp: now, note: `Uploaded ${fileName}`, actor: role },
              { status: 'EXTRACTED', timestamp: now, note: extracted.extractorSource, actor: 'Extractor' },
              {
                status: 'FLAGGED',
                timestamp: now,
                note: `Frozen: ${evaluation.flags.map((f) => f.code).join(', ')}`,
                actor: 'Policy Gate',
              },
            ],
      };

      const nextPos = isClear && evaluation.matchedPoId
        ? prev.pos.map((po) =>
            po.id === evaluation.matchedPoId
              ? { ...po, status: 'MATCHED' as const, matchedInvoiceId: invId }
              : po
          )
        : prev.pos;

      let nextAudit = appendAuditEntry(baseAudit, {
        action: 'INVOICE_RECEIVED',
        actor: role,
        invoiceId: invId,
        details: `${record.supplierName} #${record.invoiceNumber} (${formatINR(totalPaise)})`,
        timestamp: now,
      });

      nextAudit = appendAuditEntry(nextAudit, {
        action: isClear ? 'PAYMENT_PAID' : 'POLICY_FLAGGED',
        actor: isClear ? 'UPI Sandbox' : 'Policy Gate',
        invoiceId: invId,
        details: isClear
          ? `Auto-paid ${formatINR(totalPaise)} · Ref ${upiRef}`
          : `Held for owner review: ${evaluation.flags.map((f) => f.code).join(', ')}`,
        timestamp: now,
      });

      setStore({
        ...prev,
        pos: nextPos,
        invoices: [record, ...baseInvoices],
        auditLog: nextAudit,
      });
      setLatestScan(record);

      if (isClear) {
        notify(
          'success',
          `Auto-Cleared & Paid (${formatINR(totalPaise)})`,
          `${record.supplierName} passed all 6 checks · ${upiRef}`
        );
      } else {
        notify(
          'error',
          `Blocked & Held: ${evaluation.flags[0]?.code}`,
          `${record.supplierName} #${record.invoiceNumber} frozen for owner PIN approval.`
        );
      }
    },
    [notify, role, store, tamperBackup]
  );

  const handleRunScenario = async (scenario: AttackScenario) => {
    setScanning(true);
    await new Promise((r) => window.setTimeout(r, 420));
    try {
      const extracted = parseInvoiceTextOffline(
        scenario.invoiceText,
        scenario.fileName,
        store.suppliers
      );
      const fileHash = sha256Hex(`${scenario.id}|${scenario.invoiceText}`);
      commitInvoicePipeline(extracted, scenario.fileName, fileHash, {
        seedPriorEnC1First: scenario.ensureSeededPrior,
      });
    } finally {
      setScanning(false);
    }
  };

  const handleUploadFile = async (file: File) => {
    setScanning(true);
    try {
      const isText = file.type.startsWith('text/') || file.name.toLowerCase().endsWith('.txt');
      if (isText) {
        const text = await file.text();
        await new Promise((r) => window.setTimeout(r, 380));
        const extracted = parseInvoiceTextOffline(text, file.name, store.suppliers, {
          extractorNote: 'Parsed locally with built-in offline EN/HI/MR text parser.',
        });
        commitInvoicePipeline(extracted, file.name, sha256Hex(text));
        return;
      }

      // Binary PDF / PNG / JPG: attempt server-side Gemini 3.5 Flash Lite extraction first
      const base64Data = await fileToBase64(file);
      const fileHash = sha256Hex(`${file.name}|${base64Data.slice(0, 2000)}|${file.size}`);
      let geminiExtracted: ExtractedInvoiceData | null = null;
      let fallbackNote = 'Gemini key not configured; used offline filename/metadata parser.';

      try {
        const res = await fetch('/api/extract-invoice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mimeType: file.type || 'image/png',
            base64Data,
            fileName: file.name,
          }),
        });
        const data = await res.json();
        if (data?.ok && data.extracted) {
          const ex = data.extracted;
          const totalRaw = String(ex.totalAmountRaw ?? '');
          const supMatch = matchSupplierByAlias(
            `${ex.supplierName ?? ''} ${file.name}`,
            store.suppliers
          );
          const totalPaise = parseRupeesToPaise(totalRaw);
          geminiExtracted = {
            supplierNameRaw: String(ex.supplierName || file.name),
            canonicalSupplierId: supMatch.supplier?.id ?? null,
            canonicalSupplierName: supMatch.supplier?.name ?? null,
            aliasMatched: supMatch.matchedAlias,
            invoiceNumber: String(ex.invoiceNumber || `GEM-${fileHash.slice(0, 6).toUpperCase()}`),
            invoiceDate: String(ex.invoiceDate || new Date().toISOString().slice(0, 10)),
            totalAmountRaw: totalRaw,
            totalPaise,
            devanagariNormalized: containsDevanagariDigits(totalRaw),
            bankAccount: String(ex.bankAccount || ''),
            ifsc: String(ex.ifscCode || '').toUpperCase(),
            upiId: String(ex.upiId || '').toLowerCase(),
            gstin: String(ex.gstin || '').toUpperCase(),
            language: (['EN', 'HI', 'MR'].includes(ex.language) ? ex.language : detectLanguage(String(ex.rawTextExcerpt || ''))) as AppLanguage,
            rawText: String(ex.rawTextExcerpt || ''),
            lineItems: Array.isArray(ex.lineItems)
              ? ex.lineItems.map((li: { name?: string; qty?: number; unit?: string; rateRupees?: number }) => {
                  const qty = Number(li.qty) || 1;
                  const ratePaise = Math.round((Number(li.rateRupees) || 0) * 100);
                  return {
                    name: String(li.name || 'Item'),
                    qty,
                    unit: String(li.unit || 'pcs'),
                    ratePaise,
                    totalPaise: Math.round(qty * ratePaise),
                  };
                })
              : [],
            ocrAmountPaise: totalPaise,
            aiAmountPaise: totalPaise,
            ocrCrossCheckMatch: totalPaise !== null,
            confidence: typeof ex.confidence === 'number' ? Math.max(0.1, Math.min(0.99, ex.confidence)) : 0.9,
            extractorSource: 'gemini-3.5-flash-lite',
            extractionNote: 'Literal fields extracted by Gemini 3.5 Flash Lite (untrusted data only).',
          };
        } else if (data?.message) {
          fallbackNote = String(data.message);
        }
      } catch {
        fallbackNote = 'Extraction endpoint unreachable; fell back to built-in offline parser.';
      }

      if (geminiExtracted) {
        commitInvoicePipeline(geminiExtracted, file.name, fileHash);
      } else {
        const offline = parseInvoiceTextOffline(file.name.replace(/[_-]/g, ' '), file.name, store.suppliers, {
          extractorNote: fallbackNote,
        });
        commitInvoicePipeline(offline, file.name, fileHash);
      }
    } finally {
      setScanning(false);
    }
  };

  // Owner approval flow (after PIN modal confirms)
  const paying = useRef(false);
  const handleConfirmPinApproval = async () => {
    if (!pendingApproval || paying.current) return;
    const { invoice, reason, bankVerifiedByPhone } = pendingApproval;
    const now = new Date().toISOString();
    let upiRef = makeUpiRef();
    if (backendEnabled) {
      paying.current = true;
      try {
        upiRef = await payViaBackend(invoice, reason);
      } catch (e) {
        notify('error', 'Payment not completed', e instanceof Error ? e.message : 'Backend unreachable');
        return;
      } finally {
        paying.current = false;
      }
    }
    const hasBankChange = invoice.evaluation.flags.some((f) => f.code === 'BANK_CHANGED');

    setStore((prev) => {
      const baseAudit = tamperBackup ?? prev.auditLog;
      if (tamperBackup) setTamperBackup(null);

      // If bank details changed and owner ticked phone verification, update supplier + 24h cooling-off
      const nextSuppliers = prev.suppliers.map((sup) => {
        if (!hasBankChange || !bankVerifiedByPhone || sup.id !== invoice.supplierId) return sup;
        const newAcct = invoice.extracted.bankAccount || sup.accountNumber;
        const newIfsc = invoice.extracted.ifsc || sup.ifsc;
        const newUpi = invoice.extracted.upiId || sup.upiId;
        const coolingUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        return {
          ...sup,
          accountNumber: newAcct,
          ifsc: newIfsc,
          upiId: newUpi,
          bankFingerprint: fingerprintBank(newAcct, newIfsc),
          upiFingerprint: fingerprintUpi(newUpi),
          lastVerifiedAt: now,
          coolingOffUntil: coolingUntil,
        };
      });

      const nextInvoices = prev.invoices.map((inv) => {
        if (inv.id !== invoice.id) return inv;
        return {
          ...inv,
          status: 'PAID' as const,
          updatedAt: now,
          paidAt: now,
          upiRef,
          ownerReviewReason: reason,
          bankVerifiedByPhone,
          statusHistory: [
            ...inv.statusHistory,
            { status: 'APPROVED' as const, timestamp: now, note: `PIN approved: ${reason}`, actor: 'Owner' },
            { status: 'PAYING' as const, timestamp: now, note: 'Dispatched simulated UPI transfer', actor: 'Payment Agent' },
            { status: 'PAID' as const, timestamp: now, note: `Settled ref ${upiRef}`, actor: 'UPI Sandbox' },
          ],
        };
      });

      const nextPos = invoice.matchedPoId
        ? prev.pos.map((po) =>
            po.id === invoice.matchedPoId
              ? { ...po, status: 'MATCHED' as const, matchedInvoiceId: invoice.id }
              : po
          )
        : prev.pos;

      let nextAudit = appendAuditEntry(baseAudit, {
        action: 'OWNER_APPROVED',
        actor: 'Owner (PIN)',
        invoiceId: invoice.id,
        details: `Approved ${invoice.supplierName} (${formatINR(invoice.totalPaise)})${hasBankChange ? ' · Bank updated + 24h cooling-off' : ''} · "${reason}"`,
        timestamp: now,
      });
      nextAudit = appendAuditEntry(nextAudit, {
        action: 'PAYMENT_PAID',
        actor: 'UPI Sandbox',
        invoiceId: invoice.id,
        details: `Settled ${formatINR(invoice.totalPaise)} · Ref ${upiRef}`,
        timestamp: now,
      });

      return {
        suppliers: nextSuppliers,
        pos: nextPos,
        invoices: nextInvoices,
        auditLog: nextAudit,
      };
    });

    notify(
      'success',
      `Approved & Paid (${formatINR(invoice.totalPaise)})`,
      hasBankChange
        ? `${invoice.supplierName} bank updated with 24h cooling-off · ${upiRef}`
        : `Ref ${upiRef}`
    );
    setPendingApproval(null);
  };

  const handleRejectInvoice = (invoiceId: string, reason: string) => {
    const now = new Date().toISOString();
    setStore((prev) => {
      const baseAudit = tamperBackup ?? prev.auditLog;
      if (tamperBackup) setTamperBackup(null);
      const target = prev.invoices.find((i) => i.id === invoiceId);
      const nextInvoices = prev.invoices.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        return {
          ...inv,
          status: 'REJECTED' as const,
          updatedAt: now,
          rejectedReason: reason,
          statusHistory: [
            ...inv.statusHistory,
            { status: 'REJECTED' as const, timestamp: now, note: reason, actor: 'Owner' },
          ],
        };
      });
      const nextAudit = appendAuditEntry(baseAudit, {
        action: 'OWNER_REJECTED',
        actor: 'Owner',
        invoiceId,
        details: `Rejected ${target?.supplierName ?? invoiceId}: "${reason}"`,
        timestamp: now,
      });
      return { ...prev, invoices: nextInvoices, auditLog: nextAudit };
    });
    notify('warning', 'Invoice rejected', reason);
  };

  const handleSimulatePennyDrop = (supplierId: string) => {
    const now = new Date().toISOString();
    setStore((prev) => {
      const sup = prev.suppliers.find((s) => s.id === supplierId);
      if (!sup) return prev;
      const baseAudit = tamperBackup ?? prev.auditLog;
      if (tamperBackup) setTamperBackup(null);
      return {
        ...prev,
        suppliers: prev.suppliers.map((s) =>
          s.id === supplierId ? { ...s, pennyDropVerified: true, lastVerifiedAt: now } : s
        ),
        auditLog: appendAuditEntry(baseAudit, {
          action: 'PENNY_DROP_VERIFIED',
          actor: 'Owner (Sandbox)',
          invoiceId: sup.id,
          details: `Verified ₹1.00 penny-drop for ${sup.name} (${sup.ifsc})`,
          timestamp: now,
        }),
      };
    });
    notify('success', 'Penny-drop verified', 'Simulated ₹1.00 check matched the saved account fingerprint.');
  };

  const handleSaveMiniPO = (rawMessage: string) => {
    const parsed = parseWhatsAppMiniPO(rawMessage, store.suppliers);
    if (parsed.error) {
      notify('error', 'Cannot save Mini-PO', parsed.error);
      return;
    }
    const newPo = buildMiniPOFromParsed(parsed, rawMessage, store.pos.length);
    const now = new Date().toISOString();
    setStore((prev) => {
      const baseAudit = tamperBackup ?? prev.auditLog;
      if (tamperBackup) setTamperBackup(null);
      return {
        ...prev,
        pos: [newPo, ...prev.pos],
        auditLog: appendAuditEntry(baseAudit, {
          action: 'MINIPO_CREATED',
          actor: role,
          invoiceId: newPo.id,
          details: `Saved ${newPo.id} for ${newPo.supplierName} (${formatINR(newPo.totalPaise)})`,
          timestamp: now,
        }),
      };
    });
    notify('success', `Saved ${newPo.id}`, `${newPo.supplierName} · ${formatINR(newPo.totalPaise)}`);
  };

  const handleSimulateTamper = () => {
    if (store.auditLog.length === 0 || tamperBackup) return;
    setTamperBackup(store.auditLog);
    const targetIdx = Math.max(0, store.auditLog.length - 1);
    setStore((prev) => ({
      ...prev,
      auditLog: prev.auditLog.map((row, idx) =>
        idx === targetIdx
          ? { ...row, details: `${row.details} [TAMPERED: ₹99,999.00]` }
          : row
      ),
    }));
    notify('error', 'TAMPER DETECTED', 'Modified an audit row in memory — hash chain integrity broken.');
  };

  const handleRestoreTamper = () => {
    if (!tamperBackup) return;
    setStore((prev) => ({ ...prev, auditLog: tamperBackup }));
    setTamperBackup(null);
    notify('success', 'Chain restored', 'Original SHA-256 sealed ledger restored.');
  };

  const handleExportCsv = () => {
    const header = ['Invoice ID', 'Supplier', 'Invoice Number', 'Language', 'Amount (INR)', 'Status', 'Matched PO', 'UPI Ref', 'Updated At'];
    const rows = store.invoices.map((inv) => [
      inv.id,
      inv.supplierName,
      inv.invoiceNumber,
      inv.language,
      formatINR(inv.totalPaise).replace('₹', 'INR '),
      inv.status,
      inv.matchedPoId ?? '',
      inv.upiRef ?? '',
      inv.updatedAt,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dukaanpay_ledger_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('success', 'CSV exported', `${rows.length} invoice records downloaded.`);
  };

  const handleResetDemo = () => {
    const fresh = createSeedBundle();
    setTamperBackup(null);
    setStore(fresh);
    setLatestScan(null);
    setSelectedInvoice(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    notify('info', 'Demo data reset', 'Restored 6 suppliers, 6 Mini-POs, and 2 seeded invoices.');
  };

  if (!inWorkspace) {
    return (
      <>
        <LandingPage
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onEnter={(selectedRole) => {
            setRole(selectedRole);
            setInWorkspace(true);
            setActiveTab('overview');
            notify(
              selectedRole === 'OWNER' ? 'success' : 'warning',
              selectedRole === 'OWNER' ? 'Entered Owner Mode' : 'Entered Staff (Locked) Mode',
              selectedRole === 'OWNER'
                ? 'Full access enabled. Demo approval PIN: 2027'
                : 'Approvals & full bank details are locked (RBAC HTTP 403).'
            );
          }}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const navItems: Array<{ id: AppTab; label: string; Icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'overview', label: t.navOverview, Icon: LayoutDashboard },
    { id: 'scan', label: t.navScan, Icon: FileScan },
    { id: 'approvals', label: t.navApprovals, Icon: CheckSquare, badge: heldCount > 0 ? heldCount : undefined },
    { id: 'minipo', label: t.navMiniPo, Icon: MessageSquareText },
    { id: 'proof', label: t.navProof, Icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#181A1F] dark:bg-[#111317] dark:text-[#F4F5F7]">
      {/* Persistent Sandbox Disclaimer Bar */}
      <div className="sticky top-0 z-30 bg-[#181A1F] text-[#E5E7EB] text-[11px] font-medium px-3 py-1.5 text-center border-b border-[#2B303B]">
        {t.disclaimer}
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar (>= 900px) */}
        <aside className="desktop-sidebar w-60 shrink-0 flex-col bg-[#181A1F] text-[#E5E7EB] border-r border-[#2B303B]">
          <div className="p-5 border-b border-[#2B303B] flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#E0A800] text-[#181A1F] font-display font-bold text-sm shrink-0">
              D
            </span>
            <div className="min-w-0">
              <p className="font-display font-bold text-base text-white leading-tight truncate">
                DukaanPay AI
              </p>
              <p className="text-[11px] text-[#A1A7B5] truncate">RP-1 Payment Agent</p>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1" aria-label="Primary navigation">
            {navItems.map(({ id, label, Icon, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E0A800] text-[#181A1F] font-bold'
                      : 'text-[#A1A7B5] font-medium hover:bg-[#232730] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-[#181A1F]' : 'text-[#A1A7B5]'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 text-[11px] font-bold rounded tabular-nums ${
                        active ? 'bg-[#181A1F] text-[#E0A800]' : 'bg-[#C2410C] text-white'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Role switcher inside sidebar */}
          <div className="p-3 border-t border-[#2B303B] space-y-2">
            <p className="text-[11px] font-medium text-[#A1A7B5] px-1">Active Access Role</p>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#111317]">
              <button
                type="button"
                onClick={() => setRole('OWNER')}
                className={`py-1.5 rounded text-xs font-bold cursor-pointer ${
                  role === 'OWNER' ? 'bg-[#E0A800] text-[#181A1F]' : 'text-[#A1A7B5] hover:text-white'
                }`}
              >
                Owner
              </button>
              <button
                type="button"
                onClick={() => setRole('STAFF')}
                className={`py-1.5 rounded text-xs font-bold cursor-pointer ${
                  role === 'STAFF' ? 'bg-[#C2410C] text-white' : 'text-[#A1A7B5] hover:text-white'
                }`}
              >
                Staff
              </button>
            </div>
            <button
              type="button"
              onClick={() => setInWorkspace(false)}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium text-[#A1A7B5] hover:bg-[#232730] hover:text-white cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.navLanding}</span>
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="bg-white dark:bg-[#1A1D24] border-b border-[#DFE2E8] dark:border-[#2B303B] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="font-display text-lg font-bold text-[#181A1F] dark:text-[#F4F5F7] truncate">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
              <button
                type="button"
                onClick={() => setRole((r) => (r === 'OWNER' ? 'STAFF' : 'OWNER'))}
                title="Switch Owner / Staff access role"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border whitespace-nowrap cursor-pointer ${
                  role === 'OWNER'
                    ? 'bg-[#ECFDF3] text-[#166B31] border-[#A6F4C5] dark:bg-[#10281B] dark:text-[#34C26B] dark:border-[#1F5135]'
                    : 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74] dark:bg-[#2E1B10] dark:text-[#FB923C] dark:border-[#7C2D12]'
                }`}
              >
                {role === 'OWNER' ? t.roleOwner : t.roleStaff}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Language Selector */}
              <div className="inline-flex items-center gap-1.5">
                <label htmlFor="ui-lang-select" className="sr-only">
                  {t.uiLanguage}
                </label>
                <select
                  id="ui-lang-select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                  aria-label="UI Language"
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] text-[#181A1F] dark:text-[#F4F5F7] cursor-pointer"
                >
                  <option value="EN">EN</option>
                  <option value="HI">हिन्दी</option>
                  <option value="MR">मराठी</option>
                </select>
              </div>

              {/* Privacy Blur Toggle + Reveal (10s) */}
              <button
                type="button"
                onClick={() => {
                  setPrivacyBlur((b) => !b);
                  setRevealSeconds(0);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] hover:border-[#E0A800] dark:hover:border-[#EAB308] cursor-pointer whitespace-nowrap"
              >
                {privacyBlur ? (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {privacyBlur ? t.privacyOn : t.privacyOff}
                </span>
              </button>

              {privacyBlur && (
                <button
                  type="button"
                  onClick={() => setRevealSeconds((s) => (s > 0 ? 0 : 10))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#E0A800] text-[#181A1F] hover:bg-[#C99600] dark:bg-[#EAB308] dark:text-[#181A1F] dark:hover:bg-[#CA9A04] cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{revealSeconds > 0 ? `${t.hideNow} (${revealSeconds}s)` : t.reveal10s}</span>
                </button>
              )}

              {/* Light / Dark Toggle */}
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-1.5 rounded-lg border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] hover:border-[#E0A800] dark:hover:border-[#EAB308] cursor-pointer"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4 text-[#181A1F]" aria-hidden="true" />
                )}
              </button>

              {/* Lock Screen */}
              <button
                type="button"
                onClick={() => {
                  setLockReason('manual');
                  setLocked(true);
                }}
                aria-label={t.lockScreen}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#DFE2E8] dark:border-[#2B303B] bg-[#F5F6F8] dark:bg-[#111317] hover:border-[#B42318] cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">{t.lockScreen}</span>
              </button>
            </div>
          </header>

          {/* Main View Content */}
          <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
            {activeTab === 'overview' && (
              <OverviewTab
                language={language}
                invoices={store.invoices}
                blurred={effectiveBlurred}
                weeklyPaidPaise={weeklyPaidPaise}
                onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'scan' && (
              <ScanLabTab
                language={language}
                role={role}
                blurred={effectiveBlurred}
                latestResult={latestScan}
                scanning={scanning}
                onRunScenario={handleRunScenario}
                onUploadFile={handleUploadFile}
                onGoToApprovals={() => setActiveTab('approvals')}
              />
            )}

            {activeTab === 'approvals' && (
              <ApprovalsTab
                language={language}
                role={role}
                blurred={effectiveBlurred}
                invoices={store.invoices}
                suppliers={store.suppliers}
                onRequestApprove={(invoice, reason, bankVerifiedByPhone) =>
                  setPendingApproval({ invoice, reason, bankVerifiedByPhone })
                }
                onRejectInvoice={handleRejectInvoice}
                onSimulatePennyDrop={handleSimulatePennyDrop}
              />
            )}

            {activeTab === 'minipo' && (
              <MiniPoTab
                language={language}
                suppliers={store.suppliers}
                miniPOs={store.pos}
                blurred={effectiveBlurred}
                onSaveMiniPO={handleSaveMiniPO}
              />
            )}

            {activeTab === 'proof' && (
              <ProofAuditTab
                language={language}
                auditLog={store.auditLog}
                invoices={store.invoices}
                tamperSimulated={tamperBackup !== null}
                onSimulateTamper={handleSimulateTamper}
                onRestoreTamper={handleRestoreTamper}
                onExportCsv={handleExportCsv}
                onResetDemo={handleResetDemo}
                onNotify={notify}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Sticky Bottom Navigation (< 900px) */}
      <nav
        className="mobile-bottom-nav fixed bottom-0 inset-x-0 z-30 bg-[#181A1F] border-t border-[#2B303B] justify-around items-center px-1.5 py-1.5"
        aria-label="Mobile navigation"
      >
        {navItems.map(({ id, label, Icon, badge }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-lg min-w-[58px] text-[10px] cursor-pointer transition-colors ${
                active
                  ? 'bg-[#E0A800] text-[#181A1F] font-bold'
                  : 'text-[#A1A7B5] font-medium hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-[66px]">{label.split(' ')[0]}</span>
              {badge !== undefined && (
                <span
                  className={`absolute -top-0.5 right-0.5 px-1 text-[9px] font-bold rounded ${
                    active ? 'bg-[#181A1F] text-[#E0A800]' : 'bg-[#C2410C] text-white'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Modals & Overlays */}
      <InvoiceModal
        invoice={selectedInvoice}
        role={role}
        blurred={effectiveBlurred}
        onClose={() => setSelectedInvoice(null)}
        onGoToApprovals={() => setActiveTab('approvals')}
      />

      <PinModal
        open={pendingApproval !== null}
        title="Confirm Payment Release"
        subtitle={
          pendingApproval
            ? `Release ${formatINR(pendingApproval.invoice.totalPaise)} to ${pendingApproval.invoice.supplierName} (#${pendingApproval.invoice.invoiceNumber}) in simulated UPI mode.`
            : ''
        }
        confirmLabel="Approve & Pay"
        onConfirm={handleConfirmPinApproval}
        onCancel={() => setPendingApproval(null)}
      />

      {locked && (
        <LockScreen
          reason={lockReason}
          onUnlock={() => {
            setLocked(false);
            notify('success', 'Workspace unlocked', 'Owner PIN accepted.');
          }}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
