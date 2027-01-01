export const lists = [
  ['protection', 'Protection des sols et du chantier'],
  ['truck', 'Camion'],
  ['hapsheim', 'Stockage rue de Hapsheim'],
  ['garage1', 'Garage 1'], ['garage2', 'Garage 2'], ['garage3', 'Garage 3'],
] as const;
export type ListKey = typeof lists[number][0];
export const protections = ['Rouleaux de protection des sols', 'Bâches de protection', 'Ruban de masquage',
  'Protections d’angles', 'Cloison anti-poussière', 'Sacs à gravats'] as const;
export type Item = { id:string; label:string; quantity:string; checked:boolean; version:number };
export type Change =
  | {kind:'add'; label:string; quantity:string}
  | {kind:'edit'; id:string; version:number; label:string; quantity:string}
  | {kind:'check'; id:string; version:number; checked:boolean}
  | {kind:'remove'; id:string; version:number; confirmed:true};
export function isList(value:unknown):value is ListKey {
  return lists.some(([key])=>key===value);
}
export function validChange(input:unknown):input is Change {
  if (!input || typeof input !== 'object') return false;
  const x=input as Record<string,unknown>;
  if (x.kind!=='add' && (typeof x.id!=='string' ||
    !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(x.id) ||
    !Number.isSafeInteger(x.version) || Number(x.version)<1)) return false;
  switch(x.kind) {
    case 'check': return typeof x.checked==='boolean';
    case 'remove': return x.confirmed===true;
    case 'edit': case 'add':
      return typeof x.label==='string' && !!x.label.trim() && x.label.length<=120 &&
        typeof x.quantity==='string' && x.quantity.length<=40;
    default: return false;
  }
}
