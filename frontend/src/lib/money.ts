// Strict integer-paise money utilities (zero floating-point arithmetic).

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export const WEEKLY_BUDGET_PAISE = 5_000_000; // ₹50,000.00
export const OVER_PO_TOLERANCE_PERCENT = 2; // >2% flags OVER_PO

export function containsDevanagariDigits(input: string): boolean {
  return /[०-९]/.test(input);
}

export function normalizeDevanagariDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Parses a rupee string (e.g. "₹12,450.50", "३१००.००", "32.5", "6850") into integer paise.
 * Never uses parseFloat for arithmetic.
 */
export function parseRupeesToPaise(raw: string): number | null {
  if (!raw) return null;
  const normalized = normalizeDevanagariDigits(raw)
    .replace(/₹|rs\.?|inr|\s|,/gi, '')
    .trim();
  if (!normalized) return null;

  const match = normalized.match(/^(\d+)(?:\.(\d{1,4}))?$/);
  if (!match) return null;

  const wholeStr = match[1];
  const fracRaw = (match[2] ?? '').padEnd(2, '0');
  const paiseStr = fracRaw.slice(0, 2);
  const roundDigit = fracRaw.length > 2 ? Number(fracRaw[2]) : 0;

  const whole = Number(wholeStr);
  let paise = Number(paiseStr);
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(paise)) return null;
  if (roundDigit >= 5) paise += 1;

  return whole * 100 + paise;
}

/**
 * Multiplies a quantity (may have up to 2 decimals like 1.5 kg) by an integer-paise unit rate
 * without floating-point drift.
 */
export function multiplyQtyByPaise(qty: number, unitRatePaise: number): number {
  const scaledQty = Math.round(qty * 100); // hundredths
  return Math.round((scaledQty * unitRatePaise) / 100);
}

/**
 * Formats integer paise in Indian numbering system: ₹12,450.00 / ₹1,25,000.00
 */
export function formatINR(paise: number, showSign = false): string {
  const isNeg = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const rupeeStr = String(rupees);
  let formattedRupees = rupeeStr;
  if (rupeeStr.length > 3) {
    const lastThree = rupeeStr.slice(-3);
    const rest = rupeeStr.slice(0, -3);
    const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    formattedRupees = `${groupedRest},${lastThree}`;
  }

  const sign = isNeg ? '-' : showSign && paise > 0 ? '+' : '';
  return `${sign}₹${formattedRupees}.${String(remPaise).padStart(2, '0')}`;
}

export function maskAccount(accountNumber: string): string {
  if (!accountNumber) return '—';
  const clean = accountNumber.replace(/\s+/g, '');
  if (clean.length <= 4) return '••••';
  return `•••• •••• ${clean.slice(-4)}`;
}

export function maskUpi(upiId: string): string {
  if (!upiId) return '—';
  const [user, handle] = upiId.split('@');
  if (!handle) return '••••';
  const visible = user.length <= 2 ? user : user.slice(0, 2);
  return `${visible}•••@${handle}`;
}

export function maskIfsc(ifsc: string): string {
  if (!ifsc) return '—';
  if (ifsc.length <= 4) return ifsc;
  return `${ifsc.slice(0, 4)}•••${ifsc.slice(-3)}`;
}

export function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}
