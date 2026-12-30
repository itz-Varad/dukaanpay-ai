import type { AuditEntry } from '../types';
import { sha256Hex } from './sha256';

export const GENESIS_HASH = '0'.repeat(64);

export function computeAuditHash(
  previousHash: string,
  action: string,
  actor: string,
  timestamp: string,
  invoiceId: string,
  details: string
): string {
  return sha256Hex(`${previousHash}|${action}|${actor}|${timestamp}|${invoiceId}|${details}`);
}

export function appendAuditEntry(
  ledger: AuditEntry[],
  params: {
    action: string;
    actor: string;
    invoiceId: string;
    details: string;
    timestamp?: string;
  }
): AuditEntry[] {
  const prev = ledger[ledger.length - 1];
  const previousHash = prev ? prev.hash : GENESIS_HASH;
  const index = ledger.length;
  const timestamp = params.timestamp ?? new Date().toISOString();
  const hash = computeAuditHash(
    previousHash,
    params.action,
    params.actor,
    timestamp,
    params.invoiceId,
    params.details
  );

  const entry: AuditEntry = {
    index,
    id: `AUD-${String(index + 1).padStart(4, '0')}`,
    timestamp,
    action: params.action,
    actor: params.actor,
    invoiceId: params.invoiceId,
    details: params.details,
    previousHash,
    hash,
  };

  return [...ledger, entry];
}

export interface ChainVerificationResult {
  valid: boolean;
  totalEntries: number;
  brokenAtIndex: number | null;
  reason: string | null;
}

export function verifyAuditChain(ledger: AuditEntry[]): ChainVerificationResult {
  if (ledger.length === 0) {
    return { valid: true, totalEntries: 0, brokenAtIndex: null, reason: null };
  }

  for (let i = 0; i < ledger.length; i++) {
    const entry = ledger[i];
    const expectedPrev = i === 0 ? GENESIS_HASH : ledger[i - 1].hash;

    if (entry.previousHash !== expectedPrev) {
      return {
        valid: false,
        totalEntries: ledger.length,
        brokenAtIndex: i,
        reason: `Entry ${entry.id} links to a mismatched previous hash.`,
      };
    }

    const recomputed = computeAuditHash(
      entry.previousHash,
      entry.action,
      entry.actor,
      entry.timestamp,
      entry.invoiceId,
      entry.details
    );

    if (entry.hash !== recomputed) {
      return {
        valid: false,
        totalEntries: ledger.length,
        brokenAtIndex: i,
        reason: `Entry ${entry.id} content hash mismatch — row was altered after sealing.`,
      };
    }
  }

  return {
    valid: true,
    totalEntries: ledger.length,
    brokenAtIndex: null,
    reason: null,
  };
}
