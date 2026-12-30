import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatINR,
  normalizeDevanagariDigits,
  parseRupeesToPaise,
  multiplyQtyByPaise,
} from './money';
import { parseWhatsAppMiniPO } from './whatsappParser';
import { createInitialSuppliers, createInitialMiniPOs } from './syntheticData';
import {
  evaluateDeterministicPolicy,
  parseInvoiceTextOffline,
  runBenchmarkSuite,
} from './riskEngine';
import { appendAuditEntry, verifyAuditChain } from './auditChain';
import { sha256Hex } from './sha256';

test('integer-paise math and Indian numbering format cleanly without float drift', () => {
  assert.equal(parseRupeesToPaise('₹12,450.50'), 1245050);
  assert.equal(parseRupeesToPaise('₹३१००.००'), 310000);
  assert.equal(parseRupeesToPaise('32.50'), 3250);
  assert.equal(normalizeDevanagariDigits('०१२३४५६७८९'), '0123456789');
  assert.equal(multiplyQtyByPaise(10, 3250), 32500);
  assert.equal(formatINR(1245000), '₹12,450.00');
  assert.equal(formatINR(5800000), '₹58,000.00');
  assert.equal(formatINR(12500000), '₹1,25,000.00');
});

test('multilingual WhatsApp Mini-PO parser handles Hindi and Marathi aliases', () => {
  const suppliers = createInitialSuppliers();
  const hiParsed = parseWhatsAppMiniPO(
    'गुप्ता ट्रेडर्स: 25kg चीनी @ 44, 15L तेल @ 160, 20kg आटा @ 35',
    suppliers
  );
  assert.equal(hiParsed.error, null);
  assert.equal(hiParsed.supplier?.id, 'sup-gupta');
  assert.equal(hiParsed.items.length, 3);
  assert.equal(hiParsed.totalPaise, 420000);

  const mrParsed = parseWhatsAppMiniPO(
    'पाटील मेडिकल्स: ३० स्ट्रिप्स डोलो @ ३२, १५ क्रोसिन @ ७५',
    suppliers
  );
  assert.equal(mrParsed.error, null);
  assert.equal(mrParsed.supplier?.id, 'sup-patil');
  assert.equal(mrParsed.totalPaise, 208500);
});

test('independent bank/UPI comparison avoids false positives when only one is printed', () => {
  const suppliers = createInitialSuppliers();
  const pos = createInitialMiniPOs();
  const upiOnlyText = `Supplier: Kulkarni Packaging\nInvoice No: T-UPI-1\nTotal Payable: ₹1,825.00\nUPI: kulkarni.pack@demo`;
  const extracted = parseInvoiceTextOffline(upiOnlyText, 'upi_only.txt', suppliers);
  const evaluation = evaluateDeterministicPolicy({
    extracted,
    fileHash: sha256Hex(upiOnlyText),
    suppliers,
    miniPOs: pos,
    existingInvoices: [],
    weeklyPaidPaise: 0,
  });
  assert.equal(evaluation.verdict, 'CLEAR');
  assert.equal(evaluation.flags.length, 0);
});

test('18-invoice EN/HI/MR benchmark catches 12/12 faults and passes 6/6 clean with 0 false positives', () => {
  const summary = runBenchmarkSuite();
  assert.equal(summary.total, 18);
  assert.equal(summary.faultsTotal, 12);
  assert.equal(summary.faultsCaught, 12);
  assert.equal(summary.cleanTotal, 6);
  assert.equal(summary.cleanPassed, 6);
  assert.equal(summary.falsePositives, 0);
  assert.equal(summary.falseNegatives, 0);
  assert.equal(summary.byLanguage.EN.passed, 6);
  assert.equal(summary.byLanguage.HI.passed, 6);
  assert.equal(summary.byLanguage.MR.passed, 6);
});

test('SHA-256 audit hash chain verifies intact and detects tampered rows', () => {
  let chain = appendAuditEntry([], {
    action: 'INVOICE_RECEIVED',
    actor: 'System',
    invoiceId: 'INV-1',
    details: 'Received ₹2,950.00',
    timestamp: '2026-12-29T00:00:00.000Z',
  });
  chain = appendAuditEntry(chain, {
    action: 'PAYMENT_PAID',
    actor: 'UPI Sandbox',
    invoiceId: 'INV-1',
    details: 'Paid ₹2,950.00',
    timestamp: '2026-12-29T00:01:00.000Z',
  });

  assert.equal(verifyAuditChain(chain).valid, true);

  const tampered = chain.map((row, idx) =>
    idx === 0 ? { ...row, details: 'Received ₹29,500.00' } : row
  );
  const check = verifyAuditChain(tampered);
  assert.equal(check.valid, false);
  assert.equal(check.brokenAtIndex, 0);
});
