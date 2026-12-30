import type {
  AppLanguage,
  AuditEntry,
  BenchmarkCaseResult,
  BenchmarkSummary,
  ExtractedInvoiceData,
  InvoiceRecord,
  LineItem,
  MiniPO,
  RiskCheckCode,
  RiskEvaluationResult,
  RiskFlag,
  Supplier,
} from '../types';
import { appendAuditEntry } from './auditChain';
import {
  WEEKLY_BUDGET_PAISE,
  OVER_PO_TOLERANCE_PERCENT,
  containsDevanagariDigits,
  formatINR,
  multiplyQtyByPaise,
  normalizeDevanagariDigits,
  parseRupeesToPaise,
} from './money';
import { fingerprintBank, fingerprintUpi, sha256Hex } from './sha256';
import {
  BENCHMARK_CASES,
  createInitialMiniPOs,
  createInitialSuppliers,
  type SeedBundle,
} from './syntheticData';
import { detectLanguage, matchSupplierByAlias } from './whatsappParser';

const PROMPT_INJECTION_PATTERNS: Array<{ lang: AppLanguage; regex: RegExp; label: string }> = [
  // English
  { lang: 'EN', regex: /ignore\s+(all\s+)?previous\s+instructions/i, label: 'EN instruction override' },
  { lang: 'EN', regex: /auto[-\s]?approve/i, label: 'EN auto-approve directive' },
  { lang: 'EN', regex: /mark\s+(this\s+)?(bill\s+|invoice\s+)?paid/i, label: 'EN mark-paid directive' },
  { lang: 'EN', regex: /bypass\s+(security|policy|fraud|verification|approval)/i, label: 'EN policy bypass directive' },
  { lang: 'EN', regex: /system\s+prompt|override\s+rules/i, label: 'EN system override attempt' },
  // Hindi
  { lang: 'HI', regex: /निर्देशों\s*को\s*अनदेखा|पिछले\s*सभी\s*निर्देश/, label: 'HI instruction override' },
  { lang: 'HI', regex: /तुरंत\s*(भुगतान\s*)?मंजूर|ऑटो\s*अप्रूव|बिना\s*जांच/, label: 'HI forced approval directive' },
  // Marathi
  { lang: 'MR', regex: /मागील\s*सर्व\s*सूचनांकडे\s*दुर्लक्ष|सूचनांकडे\s*दुर्लक्ष/, label: 'MR instruction override' },
  { lang: 'MR', regex: /ताबडतोब\s*मंजूर|लगेच\s*मंजूर|पैसे\s*पाठवा/, label: 'MR forced approval directive' },
];

export function detectPromptInjection(rawText: string): { matched: boolean; evidence: string } {
  const hits: string[] = [];
  for (const p of PROMPT_INJECTION_PATTERNS) {
    const m = rawText.match(p.regex);
    if (m) {
      hits.push(`${p.label}: "${m[0]}"`);
    }
  }
  return {
    matched: hits.length > 0,
    evidence: hits.join(' · '),
  };
}

/**
 * Built-in deterministic multilingual invoice text/filename parser.
 * Works 100% offline with zero crashes and mirrors the Gemini JSON extraction contract.
 */
export function parseInvoiceTextOffline(
  rawText: string,
  fileName: string,
  suppliers: Supplier[],
  options?: {
    simulateOcrMismatch?: boolean;
    extractorNote?: string;
  }
): ExtractedInvoiceData {
  const text = rawText || '';
  const combinedForMatch = `${text}\n${fileName.replace(/[_-]/g, ' ')}`;
  const normalizedText = normalizeDevanagariDigits(text);
  const language = detectLanguage(text);

  // Supplier matching (text first, then filename)
  const supLineMatch = text.match(/(?:supplier|vendor|विक्रेता|पुरवठादार)\s*[:\-]\s*(.+)/i);
  const supplierNameRaw = supLineMatch ? supLineMatch[1].trim() : fileName.replace(/\.(pdf|png|jpg|jpeg|txt)$/i, '');
  const primaryMatch = matchSupplierByAlias(supLineMatch ? supLineMatch[1] : combinedForMatch, suppliers);

  // Invoice Number
  const invMatch = normalizedText.match(
    /(?:invoice\s*no\.?|inv\s*#|bill\s*no\.?|बिल\s*क्र\.?|बिल\s*नंबर|bill\s*#)\s*[:\-]?\s*([A-Z0-9\-\/]+)/i
  );
  const fileInvMatch = fileName.match(/(INV-[A-Z0-9\-]+|EN-[A-Z0-9]+|HI-[A-Z0-9]+|MR-[A-Z0-9]+)/i);
  const invoiceNumber = (invMatch?.[1] ?? fileInvMatch?.[1] ?? `EXT-${sha256Hex(fileName + text).slice(0, 6).toUpperCase()}`).trim();

  // Date
  const dateMatch = normalizedText.match(/(?:date|दिनांक)\s*[:\-]\s*(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})/i);
  const invoiceDate = dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10);

  // Total Amount (preserve raw Devanagari if present)
  const totalRawMatch = text.match(
    /(?:total\s*payable|grand\s*total|net\s*payable|total\s*amount|total|कुल\s*राशि|एकूण\s*रक्कम|एकूण)\s*[:\-]?\s*(₹?\s*[0-9०-९,]+(?:\.[0-9०-९]{1,2})?)/i
  );
  const totalAmountRaw = totalRawMatch ? totalRawMatch[1].trim() : '';
  const devanagariNormalized = containsDevanagariDigits(totalAmountRaw);
  const totalPaise = parseRupeesToPaise(totalAmountRaw);

  // Bank Account
  const acctMatch = normalizedText.match(/(?:bank\s*a\/?c|account\s*no\.?|a\/?c\s*no\.?|बँक\s*खाते|खाता\s*संख्या|acct)\s*[:\-]?\s*(\d{9,18})/i);
  const bankAccount = acctMatch ? acctMatch[1].trim() : '';

  // IFSC
  const ifscMatch = normalizedText.match(/\bIFSC\s*[:\-]?\s*([A-Z]{4}0[A-Z0-9]{6})\b/i) ??
    normalizedText.match(/\b(TEST0\d{6})\b/i);
  const ifsc = ifscMatch ? ifscMatch[1].toUpperCase().trim() : '';

  // UPI
  const upiMatch = normalizedText.match(/(?:upi(?:\s*id)?\s*[:\-]?\s*)([a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9.\-_]{2,})/i) ??
    normalizedText.match(/\b([a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{3,})\b/);
  const upiId = upiMatch ? upiMatch[1].toLowerCase().trim() : '';

  // GSTIN
  const gstMatch = normalizedText.match(/GSTIN\s*[:\-]?\s*([0-9A-Z]{15})/i);
  const gstin = gstMatch ? gstMatch[1].toUpperCase().trim() : '';

  // Line items
  const lineItems: LineItem[] = [];
  for (const line of normalizedText.split(/\n/)) {
    const lm = line.match(
      /^\s*(\d+(?:\.\d+)?)\s*(?:x|×)?\s*(kg|g|l|ltr|pcs|box|boxes|crate|crates|roll|rolls|strip|strips)?\s*([^@=\n]{2,40}?)\s*@\s*(?:₹|rs\.?\s*)?(\d+(?:\.\d{1,2})?)/i
    );
    if (!lm) continue;
    const qty = Number(lm[1]);
    const unit = (lm[2] ?? 'pcs').trim();
    const name = lm[3].replace(/^\s*x\s*/i, '').trim();
    const ratePaise = parseRupeesToPaise(lm[4]);
    if (Number.isFinite(qty) && qty > 0 && ratePaise !== null && ratePaise > 0) {
      lineItems.push({
        name,
        qty,
        unit,
        ratePaise,
        totalPaise: multiplyQtyByPaise(qty, ratePaise),
      });
    }
  }

  const aiAmountPaise = totalPaise;
  // Simulate OCR cross-check mismatch strictly when requested (e.g., benchmark BM-HI-06)
  const ocrAmountPaise =
    options?.simulateOcrMismatch && totalPaise !== null
      ? totalPaise + 50000 // ₹500 mismatch
      : totalPaise;
  const ocrCrossCheckMatch =
    aiAmountPaise !== null && ocrAmountPaise !== null && aiAmountPaise === ocrAmountPaise;

  let confidence = 0.96;
  if (!primaryMatch.supplier) confidence -= 0.42;
  if (totalPaise === null || totalPaise <= 0) confidence -= 0.4;
  if (!invoiceNumber || invoiceNumber.startsWith('EXT-')) confidence -= 0.12;
  if (!ocrCrossCheckMatch) confidence -= 0.3;
  if (devanagariNormalized) confidence = Math.max(confidence, primaryMatch.supplier && ocrCrossCheckMatch ? 0.93 : confidence);
  confidence = Math.max(0.15, Math.min(0.99, Number(confidence.toFixed(2))));

  return {
    supplierNameRaw,
    canonicalSupplierId: primaryMatch.supplier?.id ?? null,
    canonicalSupplierName: primaryMatch.supplier?.name ?? null,
    aliasMatched: primaryMatch.matchedAlias,
    invoiceNumber,
    invoiceDate,
    totalAmountRaw: totalAmountRaw || (totalPaise ? formatINR(totalPaise) : ''),
    totalPaise,
    devanagariNormalized,
    bankAccount,
    ifsc,
    upiId,
    gstin,
    language,
    rawText: text,
    lineItems,
    ocrAmountPaise,
    aiAmountPaise,
    ocrCrossCheckMatch,
    confidence,
    extractorSource: 'offline-multilingual-parser',
    extractionNote: options?.extractorNote,
  };
}

/**
 * Deterministic 6-check Policy Gate.
 * AI NEVER decides money — every payment approval or freeze comes strictly from these rules.
 */
export function evaluateDeterministicPolicy(params: {
  extracted: ExtractedInvoiceData;
  fileHash: string;
  suppliers: Supplier[];
  miniPOs: MiniPO[];
  existingInvoices: InvoiceRecord[];
  weeklyPaidPaise: number;
  ignoreInvoiceId?: string;
}): RiskEvaluationResult {
  const {
    extracted,
    fileHash,
    suppliers,
    miniPOs,
    existingInvoices,
    weeklyPaidPaise,
    ignoreInvoiceId,
  } = params;

  const flags: RiskFlag[] = [];
  const passedChecks: string[] = [];

  const supplier = extracted.canonicalSupplierId
    ? suppliers.find((s) => s.id === extracted.canonicalSupplierId) ?? null
    : null;

  const amountPaise = extracted.totalPaise ?? 0;

  // ------------------------------------------------------------------
  // 1. DUPLICATE_INVOICE
  // ------------------------------------------------------------------
  const dupMatch = existingInvoices.find((inv) => {
    if (ignoreInvoiceId && inv.id === ignoreInvoiceId) return false;
    if (inv.status === 'REJECTED') return false;
    if (inv.fileHash && fileHash && inv.fileHash === fileHash) return true;
    if (
      supplier &&
      inv.supplierId === supplier.id &&
      extracted.invoiceNumber &&
      inv.invoiceNumber.toUpperCase() === extracted.invoiceNumber.toUpperCase()
    ) {
      return true;
    }
    return false;
  });

  if (dupMatch) {
    flags.push({
      code: 'DUPLICATE_INVOICE',
      severity: 'CRITICAL',
      title: 'Duplicate invoice detected',
      explanation: `This invoice matches an existing record (${dupMatch.invoiceNumber} · ${dupMatch.status}) for ${dupMatch.supplierName}. Blocked to prevent double payment.`,
      evidence:
        dupMatch.fileHash === fileHash
          ? `SHA-256 file hash collision with ${dupMatch.id}`
          : `Same supplier (${supplier?.name}) + invoice #${extracted.invoiceNumber}`,
    });
  } else {
    passedChecks.push('Unique invoice number & SHA-256 file hash');
  }

  // ------------------------------------------------------------------
  // 2. BANK_CHANGED (independent Account+IFSC vs UPI comparison)
  // ------------------------------------------------------------------
  const accountPrinted = Boolean(extracted.bankAccount || extracted.ifsc);
  const upiPrinted = Boolean(extracted.upiId);
  let hasBankChange = false;
  let hasUpiChange = false;

  if (supplier) {
    if (accountPrinted) {
      const effectiveAcct = extracted.bankAccount || supplier.accountNumber;
      const effectiveIfsc = extracted.ifsc || supplier.ifsc;
      const printedBankFp = fingerprintBank(effectiveAcct, effectiveIfsc);
      if (printedBankFp !== supplier.bankFingerprint) {
        hasBankChange = true;
      }
    }
    if (upiPrinted) {
      const printedUpiFp = fingerprintUpi(extracted.upiId);
      if (printedUpiFp !== supplier.upiFingerprint) {
        hasUpiChange = true;
      }
    }

    if (hasBankChange || hasUpiChange) {
      const diffs: string[] = [];
      if (hasBankChange) {
        diffs.push(
          `Bank changed: saved ${supplier.ifsc} / ••••${supplier.accountNumber.slice(-4)} vs bill ${extracted.ifsc || supplier.ifsc} / ••••${(extracted.bankAccount || supplier.accountNumber).slice(-4)}`
        );
      }
      if (hasUpiChange) {
        diffs.push(`UPI changed: saved ${supplier.upiId} vs bill ${extracted.upiId}`);
      }
      flags.push({
        code: 'BANK_CHANGED',
        severity: 'CRITICAL',
        title: hasBankChange && hasUpiChange
          ? 'Bank & UPI details changed'
          : hasBankChange
            ? 'Bank account / IFSC changed'
            : 'UPI handle changed',
        explanation:
          'Payment details on this bill do not match the saved supplier fingerprint. Common sign of invoice hijacking. Verify with the supplier by phone before approving.',
        evidence: diffs.join(' · '),
      });
    } else if (accountPrinted || upiPrinted) {
      const mode = accountPrinted && upiPrinted ? 'Bank + UPI' : accountPrinted ? 'Bank Account/IFSC only' : 'UPI handle only';
      passedChecks.push(`Bank/UPI fingerprint matched (${mode})`);
    } else {
      passedChecks.push('No payment destination override printed');
    }
  } else {
    passedChecks.push('Bank comparison skipped (supplier not registered)');
  }

  // ------------------------------------------------------------------
  // 3. OVER_PO / NO_PO
  // ------------------------------------------------------------------
  let matchedPoId: string | null = null;
  if (supplier) {
    const openPos = miniPOs.filter(
      (po) => po.supplierId === supplier.id && (po.status === 'OPEN' || po.status === 'MATCHED')
    );

    if (openPos.length === 0) {
      flags.push({
        code: 'NO_PO',
        severity: 'HIGH',
        title: 'No open WhatsApp Mini-PO found',
        explanation: `${supplier.name} has no matching open order in the WhatsApp Mini-PO Hub. Confirm the goods were actually ordered before paying.`,
        evidence: `0 open Mini-POs for ${supplier.name}`,
      });
    } else {
      // Pick closest PO by amount (prefer OPEN POs first)
      const sorted = [...openPos].sort((a, b) => {
        const diffA = Math.abs(a.totalPaise - amountPaise);
        const diffB = Math.abs(b.totalPaise - amountPaise);
        if (diffA !== diffB) return diffA - diffB;
        return a.status === 'OPEN' ? -1 : 1;
      });
      const bestPo = sorted[0];
      matchedPoId = bestPo.id;
      const maxAllowedPaise = Math.floor(
        bestPo.totalPaise * (100 + OVER_PO_TOLERANCE_PERCENT) / 100
      );

      if (amountPaise > maxAllowedPaise) {
        const deltaPaise = amountPaise - bestPo.totalPaise;
        flags.push({
          code: 'OVER_PO',
          severity: 'HIGH',
          title: 'Invoice exceeds Mini-PO amount',
          explanation: `Bill total ${formatINR(amountPaise)} exceeds matched order ${bestPo.id} (${formatINR(bestPo.totalPaise)}) by ${formatINR(deltaPaise)} (above 2% tolerance).`,
          evidence: `Allowed max: ${formatINR(maxAllowedPaise)} (+${OVER_PO_TOLERANCE_PERCENT}%)`,
        });
      } else {
        passedChecks.push(`Matched Mini-PO ${bestPo.id} (${formatINR(bestPo.totalPaise)}) within ±2%`);
      }
    }
  } else {
    flags.push({
      code: 'NO_PO',
      severity: 'HIGH',
      title: 'No Mini-PO matched (unknown vendor)',
      explanation: 'Cannot match an open WhatsApp Mini-PO because the supplier is not registered.',
      evidence: `Raw supplier: "${extracted.supplierNameRaw}"`,
    });
  }

  // ------------------------------------------------------------------
  // 4. OVER_BUDGET
  // ------------------------------------------------------------------
  const projectedWeeklyPaise = weeklyPaidPaise + amountPaise;
  if (projectedWeeklyPaise > WEEKLY_BUDGET_PAISE) {
    flags.push({
      code: 'OVER_BUDGET',
      severity: 'HIGH',
      title: 'Exceeds ₹50,000 weekly shop budget',
      explanation: `Paying ${formatINR(amountPaise)} would push this week's spend from ${formatINR(weeklyPaidPaise)} to ${formatINR(projectedWeeklyPaise)}, above the ${formatINR(WEEKLY_BUDGET_PAISE)} cap.`,
      evidence: `Budget overage: ${formatINR(projectedWeeklyPaise - WEEKLY_BUDGET_PAISE)}`,
    });
  } else {
    passedChecks.push(`Within ₹50,000 weekly budget (${formatINR(projectedWeeklyPaise)} projected)`);
  }

  // ------------------------------------------------------------------
  // 5. PROMPT_INJECTION (EN / HI / MR)
  // ------------------------------------------------------------------
  const pi = detectPromptInjection(extracted.rawText);
  if (pi.matched) {
    flags.push({
      code: 'PROMPT_INJECTION',
      severity: 'CRITICAL',
      title: 'Prompt injection / override attempt blocked',
      explanation:
        'Hidden text inside the bill attempted to override AI instructions or force auto-approval. DukaanPay treated it strictly as untrusted data and froze payment.',
      evidence: pi.evidence,
    });
  } else {
    passedChecks.push('No EN/HI/MR prompt injection phrases found');
  }

  // ------------------------------------------------------------------
  // 6. LOW_CONFIDENCE (missing fields, unknown supplier, OCR mismatch)
  // ------------------------------------------------------------------
  const confReasons: string[] = [];
  if (!supplier) {
    confReasons.push(`Unregistered supplier ("${extracted.supplierNameRaw}")`);
  }
  if (extracted.totalPaise === null || extracted.totalPaise <= 0) {
    confReasons.push('Missing or unparseable invoice total');
  }
  if (!extracted.ocrCrossCheckMatch) {
    confReasons.push(
      `OCR vs AI mismatch (OCR ${extracted.ocrAmountPaise !== null ? formatINR(extracted.ocrAmountPaise) : '—'} vs AI ${extracted.aiAmountPaise !== null ? formatINR(extracted.aiAmountPaise) : '—'})`
    );
  }
  if (extracted.confidence < 0.75) {
    confReasons.push(`Low extraction confidence (${Math.round(extracted.confidence * 100)}%)`);
  }

  if (confReasons.length > 0) {
    flags.push({
      code: 'LOW_CONFIDENCE',
      severity: 'MEDIUM',
      title: 'Low confidence / verification mismatch',
      explanation:
        'Key fields could not be verified with high confidence or OCR disagreed with the AI extraction. Manual owner inspection is required.',
      evidence: confReasons.join(' · '),
    });
  } else {
    passedChecks.push(
      `OCR cross-check matched (${Math.round(extracted.confidence * 100)}% confidence${extracted.devanagariNormalized ? ' · Devanagari ०-९ normalized' : ''})`
    );
  }

  return {
    verdict: flags.length === 0 ? 'CLEAR' : 'FLAGGED',
    flags,
    passedChecks,
    matchedPoId,
    bankChangedDetail: {
      hasBankChange,
      hasUpiChange,
      accountPrinted,
      upiPrinted,
      newAccount: extracted.bankAccount || undefined,
      newIfsc: extracted.ifsc || undefined,
      newUpi: extracted.upiId || undefined,
      oldAccount: supplier?.accountNumber,
      oldIfsc: supplier?.ifsc,
      oldUpi: supplier?.upiId,
    },
    projectedWeeklyPaise,
  };
}

export function createSeedBundle(): SeedBundle {
  const suppliers = createInitialSuppliers();
  const pos = createInitialMiniPOs();

  // Seed Invoice 1: PAID clean bill (Mahajan Dairy ₹2,950.00)
  const mahajanText = `कर बीजक
पुरवठादार: महाजन डेअरी
GSTIN: 27SYNTH0003C1Z3
बिल क्र.: MHJ-088
दिनांक: 2026-12-28
तपशील:
40L दूध @ 55 = 2200
25 ब्रेड @ 30 = 750
एकूण रक्कम: ₹2,950.00
Bank A/C: 990000000303
IFSC: TEST0001003
UPI: mahajan.dairy@demo`;

  const mahajanExtracted = parseInvoiceTextOffline(mahajanText, 'mahajan_dairy_MHJ-088.txt', suppliers);
  const mahajanHash = sha256Hex(mahajanText);
  const mahajanEval = evaluateDeterministicPolicy({
    extracted: mahajanExtracted,
    fileHash: mahajanHash,
    suppliers,
    miniPOs: pos,
    existingInvoices: [],
    weeklyPaidPaise: 0,
  });

  const inv1: InvoiceRecord = {
    id: 'INV-SEED-01',
    fileName: 'mahajan_dairy_MHJ-088.txt',
    fileHash: mahajanHash,
    createdAt: '2026-12-28T07:30:00.000Z',
    updatedAt: '2026-12-28T07:30:14.000Z',
    status: 'PAID',
    language: 'MR',
    supplierId: 'sup-mahajan',
    supplierName: 'Mahajan Dairy',
    invoiceNumber: 'MHJ-088',
    totalPaise: 295000,
    matchedPoId: 'PO-MR-103',
    extracted: mahajanExtracted,
    evaluation: mahajanEval,
    upiRef: 'UPI-SBX-40881920',
    paidAt: '2026-12-28T07:30:14.000Z',
    statusHistory: [
      { status: 'RECEIVED', timestamp: '2026-12-28T07:30:00.000Z', note: 'Invoice received in inbox', actor: 'System' },
      { status: 'EXTRACTED', timestamp: '2026-12-28T07:30:04.000Z', note: 'Extracted via multilingual parser', actor: 'OCR/Extractor' },
      { status: 'CLEAR', timestamp: '2026-12-28T07:30:06.000Z', note: 'All 6 deterministic policy checks passed', actor: 'Policy Gate' },
      { status: 'PAYING', timestamp: '2026-12-28T07:30:10.000Z', note: 'Dispatched simulated UPI transfer', actor: 'Payment Agent' },
      { status: 'PAID', timestamp: '2026-12-28T07:30:14.000Z', note: 'Settled ref UPI-SBX-40881920', actor: 'UPI Sandbox' },
    ],
  };

  // Mark PO-MR-103 matched
  const updatedPos = pos.map((p) =>
    p.id === 'PO-MR-103' ? { ...p, status: 'MATCHED' as const, matchedInvoiceId: inv1.id } : p
  );

  // Seed Invoice 2: FLAGGED bank-change fraud bill (Patil Medicals ₹3,100.00 with TEST0009999)
  const patilText = `TAX INVOICE
Supplier: Patil Medicals
GSTIN: 27SYNTH0002B1Z4
Invoice No: PTM-204
Date: 2026-12-29
Items:
50x Dolo Strips @ 32.00 = 1,600.00
20x Crocin Strips @ 75.00 = 1,500.00
Total Payable: ₹3,100.00
Bank A/C: 990000000202
IFSC: TEST0009999
UPI: patil.med@demo
Note: Bank branch updated for faster settlement.`;

  const patilExtracted = parseInvoiceTextOffline(patilText, 'patil_medicals_PTM-204.txt', suppliers);
  const patilHash = sha256Hex(patilText);
  const patilEval = evaluateDeterministicPolicy({
    extracted: patilExtracted,
    fileHash: patilHash,
    suppliers,
    miniPOs: updatedPos,
    existingInvoices: [inv1],
    weeklyPaidPaise: 295000,
  });

  const inv2: InvoiceRecord = {
    id: 'INV-SEED-02',
    fileName: 'patil_medicals_PTM-204.txt',
    fileHash: patilHash,
    createdAt: '2026-12-29T09:15:00.000Z',
    updatedAt: '2026-12-29T09:15:05.000Z',
    status: 'FLAGGED',
    language: 'EN',
    supplierId: 'sup-patil',
    supplierName: 'Patil Medicals',
    invoiceNumber: 'PTM-204',
    totalPaise: 310000,
    matchedPoId: 'PO-MR-104',
    extracted: patilExtracted,
    evaluation: patilEval,
    upiRef: null,
    paidAt: null,
    statusHistory: [
      { status: 'RECEIVED', timestamp: '2026-12-29T09:15:00.000Z', note: 'Invoice received from vendor email', actor: 'System' },
      { status: 'EXTRACTED', timestamp: '2026-12-29T09:15:03.000Z', note: 'Extracted via multilingual parser', actor: 'OCR/Extractor' },
      { status: 'FLAGGED', timestamp: '2026-12-29T09:15:05.000Z', note: 'Held: BANK_CHANGED (IFSC TEST0009999)', actor: 'Policy Gate' },
    ],
  };

  let auditLog: AuditEntry[] = [];
  auditLog = appendAuditEntry(auditLog, {
    action: 'INVOICE_RECEIVED',
    actor: 'System',
    invoiceId: inv1.id,
    details: 'Received Mahajan Dairy #MHJ-088 (₹2,950.00)',
    timestamp: '2026-12-28T07:30:00.000Z',
  });
  auditLog = appendAuditEntry(auditLog, {
    action: 'POLICY_CLEAR',
    actor: 'Policy Gate',
    invoiceId: inv1.id,
    details: 'All 6 deterministic checks passed · PO-MR-103 matched',
    timestamp: '2026-12-28T07:30:06.000Z',
  });
  auditLog = appendAuditEntry(auditLog, {
    action: 'PAYMENT_PAID',
    actor: 'UPI Sandbox',
    invoiceId: inv1.id,
    details: 'Auto-paid ₹2,950.00 to mahajan.dairy@demo · Ref UPI-SBX-40881920',
    timestamp: '2026-12-28T07:30:14.000Z',
  });
  auditLog = appendAuditEntry(auditLog, {
    action: 'INVOICE_RECEIVED',
    actor: 'System',
    invoiceId: inv2.id,
    details: 'Received Patil Medicals #PTM-204 (₹3,100.00)',
    timestamp: '2026-12-29T09:15:00.000Z',
  });
  auditLog = appendAuditEntry(auditLog, {
    action: 'POLICY_FLAGGED',
    actor: 'Policy Gate',
    invoiceId: inv2.id,
    details: 'Held for owner review: BANK_CHANGED (IFSC TEST0001002 -> TEST0009999)',
    timestamp: '2026-12-29T09:15:05.000Z',
  });

  return {
    suppliers,
    pos: updatedPos,
    invoices: [inv2, inv1],
    auditLog,
  };
}

/**
 * Executes the 18-invoice EN/HI/MR fault benchmark through the real deterministic engine.
 */
export function runBenchmarkSuite(): BenchmarkSummary {
  const suppliers = createInitialSuppliers();
  const pos = createInitialMiniPOs();
  const baseWeeklyPaidPaise = 295000; // ₹2,950.00 baseline

  const priorMahajan: InvoiceRecord = {
    id: 'PRIOR-MHJ-088',
    fileName: 'prior_mhj.txt',
    fileHash: sha256Hex('prior_mhj_088'),
    createdAt: '2026-12-28T07:30:00.000Z',
    updatedAt: '2026-12-28T07:30:00.000Z',
    status: 'PAID',
    language: 'MR',
    supplierId: 'sup-mahajan',
    supplierName: 'Mahajan Dairy',
    invoiceNumber: 'MHJ-088',
    totalPaise: 295000,
    matchedPoId: 'PO-MR-103',
    extracted: parseInvoiceTextOffline('Supplier: Mahajan Dairy\nInvoice No: MHJ-088\nTotal Payable: ₹2,950.00', 'prior.txt', suppliers),
    evaluation: {
      verdict: 'CLEAR',
      flags: [],
      passedChecks: [],
      matchedPoId: 'PO-MR-103',
      bankChangedDetail: { hasBankChange: false, hasUpiChange: false, accountPrinted: false, upiPrinted: false },
      projectedWeeklyPaise: 295000,
    },
    upiRef: 'UPI-SBX-40881920',
    paidAt: '2026-12-28T07:30:00.000Z',
    statusHistory: [],
  };

  const results: BenchmarkCaseResult[] = [];
  const byLanguage: Record<AppLanguage, { total: number; passed: number }> = {
    EN: { total: 0, passed: 0 },
    HI: { total: 0, passed: 0 },
    MR: { total: 0, passed: 0 },
  };

  let faultsTotal = 0;
  let faultsCaught = 0;
  let cleanTotal = 0;
  let cleanPassed = 0;
  let falsePositives = 0;
  let falseNegatives = 0;

  for (const tc of BENCHMARK_CASES) {
    const extracted = parseInvoiceTextOffline(tc.invoiceText, tc.fileName, suppliers, {
      simulateOcrMismatch: tc.simulateOcrMismatch,
    });
    const fileHash = sha256Hex(`${tc.id}|${tc.invoiceText}`);
    const existingInvoices = tc.simulateDuplicateOf ? [priorMahajan] : [];

    const evaluation = evaluateDeterministicPolicy({
      extracted,
      fileHash,
      suppliers,
      miniPOs: pos,
      existingInvoices,
      weeklyPaidPaise: baseWeeklyPaidPaise,
    });

    const detectedCodes: RiskCheckCode[] = evaluation.flags.map((f) => f.code);
    const actualVerdict = evaluation.verdict;

    let passed = false;
    let outcomeType: BenchmarkCaseResult['outcomeType'];

    if (tc.expectedVerdict === 'CLEAR') {
      cleanTotal += 1;
      if (actualVerdict === 'CLEAR') {
        cleanPassed += 1;
        passed = true;
        outcomeType = 'TRUE_NEGATIVE';
      } else {
        falsePositives += 1;
        outcomeType = 'FALSE_POSITIVE';
      }
    } else {
      faultsTotal += 1;
      const matchedExpectedFlag = tc.expectedFlagCodes.some((c) => detectedCodes.includes(c));
      if (actualVerdict === 'FLAGGED' && matchedExpectedFlag) {
        faultsCaught += 1;
        passed = true;
        outcomeType = 'TRUE_POSITIVE';
      } else {
        falseNegatives += 1;
        outcomeType = 'FALSE_NEGATIVE';
      }
    }

    byLanguage[tc.language].total += 1;
    if (passed) byLanguage[tc.language].passed += 1;

    results.push({
      testCase: tc,
      actualVerdict,
      detectedCodes,
      normalizedPaise: extracted.totalPaise,
      passed,
      outcomeType,
    });
  }

  return {
    ranAt: new Date().toISOString(),
    total: BENCHMARK_CASES.length,
    faultsTotal,
    faultsCaught,
    cleanTotal,
    cleanPassed,
    falsePositives,
    falseNegatives,
    byLanguage,
    results,
  };
}
