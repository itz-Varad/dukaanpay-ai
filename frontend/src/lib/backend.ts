// Client for the FastAPI backend. Enabled only when VITE_API_URL is set.
const BASE: string = (import.meta as any).env?.VITE_API_URL ?? '';
export const backendEnabled = Boolean(BASE);

async function api<T>(path: string, body?: unknown, base = BASE): Promise<T> {
  const res = await fetch(`${base}/api/v1${path}`, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? data?.detail ?? data?.error?.message ?? `Request failed (${res.status})`);
  return data as T;
}

export async function payViaBackend(
  inv: { supplierName: string; invoiceNumber: string; totalPaise: number },
  reason: string,
  base = BASE,
): Promise<string> {
  const suppliers = await api<{ id: number; name: string }[]>('/suppliers?limit=500', undefined, base);
  const supplier = suppliers.find((s) => s.name === inv.supplierName)
    ?? await api<{ id: number }>('/suppliers', { name: inv.supplierName }, base);
  const existing = await api<{ id: number; invoice_number: string; amount: number; status: string }[]>(
    `/invoices?limit=500&supplier_id=${supplier.id}`, undefined, base);
  const today = new Date().toISOString().slice(0, 10);
  const amount = inv.totalPaise / 100;
  const found = existing.find((i) => i.invoice_number === inv.invoiceNumber && i.status !== 'duplicate');
  if (found && found.amount !== amount) throw new Error('Backend has this invoice number with a different amount');
  const record = found ?? await api<{ id: number }>('/invoices', {
    supplier_id: supplier.id, invoice_number: inv.invoiceNumber, amount, invoice_date: today, due_date: today,
  }, base);
  await api(`/invoices/${record.id}/decision`, { action: 'approved', decided_by: 'shop_owner', comment: reason }, base);
  const txn = await api<{ status: string; reference_id: string; failure_reason: string | null }>(
    `/invoices/${record.id}/pay`, {}, base);
  if (txn.status !== 'paid') throw new Error(txn.failure_reason ?? 'Simulated payment failed');
  return txn.reference_id;
}
