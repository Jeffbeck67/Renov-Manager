import { redirect } from 'next/navigation';

export const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const opt = (f: FormData, k: string) => str(f, k) || null;
export const num = (f: FormData, k: string) => {
  const v = str(f, k).replace(',', '.');
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

export function fail(path: string, message: string): never {
  redirect(`${path}?erreur=${encodeURIComponent(message)}`);
}

type Result = { error: { message: string; code?: string } | null; data?: unknown };

/** Arrête l'action si la base refuse, y compris quand RLS ne touche aucune ligne. */
export function check<T extends Result>(result: T, path: string): T {
  if (result.error) {
    const messages: Record<string, string> = {
      '23505': 'Cet élément existe déjà.',
      '23514': 'Valeur invalide (vérifiez les dates et les nombres).',
      '22P02': 'Valeur invalide.',
      '42501': 'Action non autorisée.',
    };
    fail(path, messages[result.error.code ?? ''] ?? result.error.message);
  }
  if (Array.isArray(result.data) && result.data.length === 0) fail(path, 'Action non autorisée.');
  return result;
}
