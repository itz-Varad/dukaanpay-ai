export type AppLanguage = 'EN' | 'HI' | 'MR';

export type UserRole = 'OWNER' | 'STAFF';

export type AppTab = 'overview' | 'scan' | 'approvals' | 'minipo' | 'proof';

export type InvoiceStatus =
  | 'RECEIVED'
  | 'EXTRACTED'
  | 'CLEAR'
  | 'FLAGGED'
  | 'APPROVED'
  | 'REJECTED'
  | 'PAYING'
  | 'PAID'
  | 'FAILED';

export type RiskCheckCode =
  | 'DUPLICATE_INVOICE'
  | 'BANK_CHANGED'
  | 'OVER_PO'
  | 'NO_PO'
  | 'OVER_BUDGET'
  | 'PROMPT_INJECTION'
  | 'LOW_CONFIDENCE';

export type RiskSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface LineItem {
  name: string;
  qty: number;
  unit: string;
  ratePaise: number;
  totalPaise: number;
}

export interface Supplier {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  accountNumber: string;
  ifsc: string;
  upiId: string;
  gstin: string;
  bankFingerprint: string;
  upiFingerprint: string;
  pennyDropVerified: boolean;
  lastVerifiedAt: string;
  coolingOffUntil: string | null;
}

export interface MiniPO {
  id: string;
  supplierId: string;
  supplierName: string;
  language: AppLanguage;
  rawMessage: string;
  items: LineItem[];
  totalPaise: number;
  status: 'OPEN' | 'MATCHED' | 'CLOSED';
  createdAt: string;
  matchedInvoiceId?: string;
}

export interface RiskFlag {
  code: RiskCheckCode;
  severity: RiskSeverity;
  title: string;
  explanation: string;
  evidence: string;
}

export interface ExtractedInvoiceData {
  supplierNameRaw: string;
  canonicalSupplierId: string | null;
  canonicalSupplierName: string | null;
  aliasMatched: string | null;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmountRaw: string;
  totalPaise: number | null;
  devanagariNormalized: boolean;
  bankAccount: string;
  ifsc: string;
  upiId: string;
  gstin: string;
  language: AppLanguage;
  rawText: string;
  lineItems: LineItem[];
  ocrAmountPaise: number | null;
  aiAmountPaise: number | null;
  ocrCrossCheckMatch: boolean;
  confidence: number;
  extractorSource: 'gemini-3.5-flash-lite' | 'offline-multilingual-parser';
  extractionNote?: string;
}

export interface RiskEvaluationResult {
  verdict: 'CLEAR' | 'FLAGGED';
  flags: RiskFlag[];
  passedChecks: string[];
  matchedPoId: string | null;
  bankChangedDetail: {
    hasBankChange: boolean;
    hasUpiChange: boolean;
    accountPrinted: boolean;
    upiPrinted: boolean;
    newAccount?: string;
    newIfsc?: string;
    newUpi?: string;
    oldAccount?: string;
    oldIfsc?: string;
    oldUpi?: string;
  };
  projectedWeeklyPaise: number;
}

export interface InvoiceRecord {
  id: string;
  fileName: string;
  fileHash: string;
  createdAt: string;
  updatedAt: string;
  status: InvoiceStatus;
  language: AppLanguage;
  supplierId: string | null;
  supplierName: string;
  invoiceNumber: string;
  totalPaise: number;
  matchedPoId: string | null;
  extracted: ExtractedInvoiceData;
  evaluation: RiskEvaluationResult;
  upiRef: string | null;
  paidAt: string | null;
  ownerReviewReason?: string;
  bankVerifiedByPhone?: boolean;
  rejectedReason?: string;
  failedReason?: string;
  statusHistory: Array<{
    status: InvoiceStatus;
    timestamp: string;
    note: string;
    actor: string;
  }>;
}

export interface AuditEntry {
  index: number;
  id: string;
  timestamp: string;
  action: string;
  actor: string;
  invoiceId: string;
  details: string;
  previousHash: string;
  hash: string;
}

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

export interface BenchmarkCase {
  id: string;
  language: AppLanguage;
  label: string;
  expectedVerdict: 'CLEAR' | 'FLAGGED';
  expectedFlagCodes: RiskCheckCode[];
  invoiceText: string;
  fileName: string;
  simulateDuplicateOf?: { supplierId: string; invoiceNumber: string; fileHash?: string };
  simulateOcrMismatch?: boolean;
}

export interface BenchmarkCaseResult {
  testCase: BenchmarkCase;
  actualVerdict: 'CLEAR' | 'FLAGGED';
  detectedCodes: RiskCheckCode[];
  normalizedPaise: number | null;
  passed: boolean;
  outcomeType: 'TRUE_POSITIVE' | 'TRUE_NEGATIVE' | 'FALSE_POSITIVE' | 'FALSE_NEGATIVE';
}

export interface BenchmarkSummary {
  ranAt: string;
  total: number;
  faultsTotal: number;
  faultsCaught: number;
  cleanTotal: number;
  cleanPassed: number;
  falsePositives: number;
  falseNegatives: number;
  byLanguage: Record<AppLanguage, { total: number; passed: number }>;
  results: BenchmarkCaseResult[];
}
