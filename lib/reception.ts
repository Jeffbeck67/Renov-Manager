export const receptionId = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
export const receptionOutcomes = { accepted: 'Reçue sans réserve', reserved: 'Reçue avec réserves', refused: 'Réception refusée' } as const;

export type Strokes = [number, number][][];
export type ReceiptSnapshot = {
  reception_id: string; workspace_id: string; project_id: string; date: string; project: string; address: string | null;
  client: string | null; client_address: string | null; company: string; company_details: string;
  status?:string; works?:string[]; notes: string | null; reserves: { photo_jpeg?:string|null; title: string; description: string | null; due_date: string | null; resolved_at: string | null }[];
};
export type SignedReceipt = {
  reception_id: string; signed_at: string; outcome: keyof typeof receptionOutcomes; content_hash: string;
  signatory_client: string; signatory_manager: string; client_signature: Strokes; manager_signature: Strokes; snapshot: ReceiptSnapshot;
};
export function receiptSignature(raw: string): Strokes | null {
  if (!raw || raw.length > 42000) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data) || data.length === 0 || data.length > 60) return null;
    let first: [number,number] | undefined, moved = false, n = 0;
    for (const stroke of data) {
      if (!Array.isArray(stroke) || stroke.length < 2) return null;
      for (const p of stroke) {
        if (!Array.isArray(p) || p.length !== 2 || !p.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1)) return null;
        if (++n > 2000) return null;
        const point = p as [number,number];
        first ??= point;
        moved ||= point[0] !== first[0] || point[1] !== first[1];
      }
    }
    return moved ? data : null;
  } catch { return null; }
}

export function printReceiptDate(date: string | null) {
  return date ? date.slice(0,10).split('-').reverse().join('/') : '—';
}
