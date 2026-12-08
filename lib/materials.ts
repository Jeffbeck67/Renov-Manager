// Suggestions de matériel par métier. Modifiez librement ces listes.
export const TRADES: Record<string, { label: string; materials: string[] }> = {
  maconnerie: { label: 'Maçonnerie', materials: ['Ciment', 'Sable et gravier', 'Parpaings ou briques', 'Bétonnière', 'Truelle et taloche', 'Niveau', 'Étais'] },
  electricite: { label: 'Électricité', materials: ['Câbles', 'Gaines', 'Boîtes d’encastrement', 'Disjoncteurs', 'Prises et interrupteurs', 'Multimètre', 'Pince à dénuder'] },
  plomberie: { label: 'Plomberie', materials: ['Tubes (cuivre / PER / PVC)', 'Raccords', 'Robinetterie', 'Joints et téflon', 'Coupe-tube', 'Pince à sertir', 'Clé à molette'] },
  peinture: { label: 'Peinture', materials: ['Sous-couche', 'Peinture de finition', 'Enduit', 'Rouleaux et pinceaux', 'Ruban de masquage', 'Bâches de protection', 'Papier abrasif'] },
  menuiserie: { label: 'Menuiserie', materials: ['Panneaux / bois', 'Vis et chevilles', 'Scie', 'Perceuse-visseuse', 'Mètre et équerre', 'Mousse expansive'] },
  couverture: { label: 'Couverture', materials: ['Tuiles ou ardoises', 'Liteaux', 'Écran sous-toiture', 'Crochets et clous', 'Harnais antichute', 'Échelle de toit'] },
  carrelage: { label: 'Carrelage', materials: ['Carreaux', 'Colle à carrelage', 'Joint', 'Croisillons', 'Coupe-carreaux', 'Peigne cranté', 'Primaire d’accrochage'] },
  platrerie: { label: 'Plâtrerie / isolation', materials: ['Plaques de plâtre', 'Rails et montants', 'Isolant', 'Vis à plaques', 'Bandes et enduit à joint', 'Lève-plaque'] },
  chauffage: { label: 'Chauffage / climatisation', materials: ['Équipement (chaudière, PAC, split)', 'Liaisons et tubes', 'Supports', 'Calorifuge', 'Manomètre', 'Pompe à vide'] },
  terrassement: { label: 'Terrassement', materials: ['Mini-pelle', 'Brouette', 'Pelle et pioche', 'Compacteur', 'Grillage avertisseur', 'Niveau laser'] },
  autre: { label: 'Autre', materials: [] },
};

const SAFETY = ['Équipements de protection (casque, gants, chaussures)'];

export const tradeLabel = (key: string) => TRADES[key]?.label ?? key;
export function suggestMaterials(trade: string): string[] {
  const list = Object.hasOwn(TRADES, trade) ? TRADES[trade].materials : [];
  return [...list, ...SAFETY];
}
