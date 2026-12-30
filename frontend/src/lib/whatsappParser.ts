import type { AppLanguage, LineItem, MiniPO, Supplier } from '../types';
import {
  multiplyQtyByPaise,
  normalizeDevanagariDigits,
  parseRupeesToPaise,
} from './money';

export interface ParsedWhatsAppPO {
  supplier: Supplier | null;
  supplierRaw: string;
  language: AppLanguage;
  items: LineItem[];
  totalPaise: number;
  error: string | null;
}

export function detectLanguage(text: string): AppLanguage {
  if (/[\u0900-\u097F]/.test(text)) {
    if (/(पुरवठादार|एकूण|रक्कम|दूध|ब्रेड|बिल क्र|पाटील|महाजन|कुलकर्णी|देशमुख|दुर्लक्ष|मंजूर|ताबडतोब|किराणा|सण)/.test(text)) {
      return 'MR';
    }
    return 'HI';
  }
  return 'EN';
}

export function matchSupplierByAlias(text: string, suppliers: Supplier[]): {
  supplier: Supplier | null;
  matchedAlias: string | null;
} {
  const lower = text.toLowerCase();
  for (const sup of suppliers) {
    if (lower.includes(sup.name.toLowerCase())) {
      return { supplier: sup, matchedAlias: sup.name };
    }
    for (const alias of sup.aliases) {
      if (lower.includes(alias.toLowerCase())) {
        return { supplier: sup, matchedAlias: alias };
      }
    }
  }
  return { supplier: null, matchedAlias: null };
}

/**
 * Parses a WhatsApp Mini-PO string such as:
 * "गुप्ता ट्रेडर्स: 25kg चीनी @ 44, 15L तेल @ 160, 20kg आटा @ 35"
 * "पाटील मेडिकल्स: ३० स्ट्रिप्स डोलो @ ३२, १५ क्रोसिन @ ७५"
 */
export function parseWhatsAppMiniPO(
  rawMessage: string,
  suppliers: Supplier[]
): ParsedWhatsAppPO {
  const trimmed = rawMessage.trim();
  const language = detectLanguage(trimmed);

  if (!trimmed) {
    return {
      supplier: null,
      supplierRaw: '',
      language,
      items: [],
      totalPaise: 0,
      error: 'Enter a supplier message with items and @ rates.',
    };
  }

  const normalized = normalizeDevanagariDigits(trimmed);
  const colonIdx = normalized.indexOf(':');
  const supplierPart = colonIdx >= 0 ? normalized.slice(0, colonIdx).trim() : normalized;
  const itemsPart = colonIdx >= 0 ? normalized.slice(colonIdx + 1).trim() : normalized;

  const { supplier } = matchSupplierByAlias(supplierPart, suppliers);
  const fallbackMatch = supplier ? null : matchSupplierByAlias(normalized, suppliers);
  const resolvedSupplier = supplier ?? fallbackMatch?.supplier ?? null;

  const rawSegments = itemsPart
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const items: LineItem[] = [];

  for (const seg of rawSegments) {
    // Supports: "25kg चीनी @ 44", "10 biscuit box @ 450", "500 paper bags x 3", "10 tape rolls @ ₹32.50"
    const match = seg.match(
      /^(\d+(?:\.\d+)?)\s*(kg|g|l|ltr|ml|pcs|box|boxes|crate|crates|roll|rolls|strip|strips)?\s*(.+?)\s*(?:@|x|×)\s*(?:₹|rs\.?\s*)?(\d+(?:\.\d{1,2})?)/i
    );
    if (!match) continue;

    const qty = Number(match[1]);
    const unit = (match[2] ?? 'pcs').trim();
    const name = match[3].replace(/^of\s+/i, '').trim();
    const ratePaise = parseRupeesToPaise(match[4]);

    if (!Number.isFinite(qty) || qty <= 0 || ratePaise === null || ratePaise <= 0 || !name) {
      continue;
    }

    const totalPaise = multiplyQtyByPaise(qty, ratePaise);
    items.push({ name, qty, unit, ratePaise, totalPaise });
  }

  const totalPaise = items.reduce((acc, item) => acc + item.totalPaise, 0);

  if (!resolvedSupplier) {
    return {
      supplier: null,
      supplierRaw: supplierPart,
      language,
      items,
      totalPaise,
      error: 'Could not match supplier alias to a registered vendor.',
    };
  }

  if (items.length === 0 || totalPaise <= 0) {
    return {
      supplier: resolvedSupplier,
      supplierRaw: supplierPart,
      language,
      items: [],
      totalPaise: 0,
      error: 'Add at least one item in "qty item @ rate" format.',
    };
  }

  return {
    supplier: resolvedSupplier,
    supplierRaw: supplierPart,
    language,
    items,
    totalPaise,
    error: null,
  };
}

export function buildMiniPOFromParsed(
  parsed: ParsedWhatsAppPO,
  rawMessage: string,
  existingCount: number
): MiniPO {
  if (!parsed.supplier || parsed.items.length === 0) {
    throw new Error(parsed.error ?? 'Invalid Mini-PO');
  }
  const num = 101 + existingCount;
  return {
    id: `PO-${parsed.language}-${num}`,
    supplierId: parsed.supplier.id,
    supplierName: parsed.supplier.name,
    language: parsed.language,
    rawMessage: rawMessage.trim(),
    items: parsed.items,
    totalPaise: parsed.totalPaise,
    status: 'OPEN',
    createdAt: new Date().toISOString(),
  };
}
