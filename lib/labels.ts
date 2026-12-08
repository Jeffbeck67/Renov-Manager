export const STATUS = { a_faire: 'À faire', en_cours: 'En cours', bloquee: 'Bloquée', terminee: 'Terminée' } as const;
export const PRIORITY = { basse: 'Basse', normale: 'Normale', haute: 'Haute', urgente: 'Urgente' } as const;
export const PROJECT_STATUS = { preparation: 'En préparation', en_cours: 'En cours', receptionne: 'Réceptionné', archive: 'Archivé' } as const;
export const QUOTE_STATUS = { brouillon: 'Brouillon', envoye: 'Envoyé', accepte: 'Accepté', refuse: 'Refusé' } as const;
export const DECISION = { sans_reserve: 'Réception sans réserve', avec_reserves: 'Réception avec réserves', refusee: 'Réception refusée' } as const;
export const ROLE = { manager: 'Manager', worker: 'Intervenant' } as const;
export const UNITS = ['u', 'm', 'm²', 'm³', 'kg', 'h', 'forfait'];
export const DEFAULT_STAGES = ['Préparation', 'Gros œuvre', 'Second œuvre', 'Finitions', 'Réception'];

export const fmtDate = (d?: string | null) =>
  d ? new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC' }).format(new Date(d)) : '—';
export const fmtMoney = (n: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
export const fmtNumber = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(n);
