export type PlanStep = {
  title: string;
  phase: string;
  description: string;
};

const lot = (phase: string, title: string, description: string): PlanStep => ({
  phase, title, description,
});

// These are coordination tasks, not technical procedures or line items.
// A grouped task has no single quantity, labour rate or material template.
export const projectPresets = [
  {
    id: 'bathroom', name: 'Rénovation de salle de bain', steps: [
      lot('Préparation', 'Préparation du chantier', 'Protéger les lieux, déposer les sanitaires et revêtements existants, réaliser la démolition prévue et évacuer les gravats.'),
      lot('Plâtrerie et revêtements', 'Carrelage et plâtre', 'Reprendre les cloisons et supports, préparer les zones humides, poser le carrelage au sol et la faïence murale, et réaliser les joints.'),
      lot('Plomberie', 'Plomberie sanitaire', 'Reprendre les alimentations et évacuations, poser et raccorder les sanitaires, puis contrôler le fonctionnement et l’étanchéité.'),
      lot('Électricité', 'Électricité', 'Préparer les circuits, poser les appareillages et l’éclairage, puis effectuer les vérifications.'),
    ],
  },
  {
    id: 'kitchen', name: 'Rénovation de cuisine', steps: [
      lot('Préparation', 'Préparation et dépose', 'Protéger les lieux, déposer la cuisine et les éléments remplacés, puis évacuer les déchets.'),
      lot('Plomberie', 'Plomberie de la cuisine', 'Préparer les arrivées et évacuations, raccorder l’évier et les appareils à eau, puis contrôler les raccordements.'),
      lot('Électricité', 'Électricité et éclairage', 'Préparer les alimentations des appareils, prises et éclairages, puis vérifier leur fonctionnement.'),
      lot('Revêtements', 'Murs, sol et crédence', 'Préparer les supports, reprendre les revêtements et poser la crédence selon le projet.'),
      lot('Agencement', 'Pose de la cuisine', 'Monter les meubles, poser le plan de travail et les appareils, et réaliser les réglages et finitions.'),
    ],
  },
  {
    id: 'apartment', name: 'Rénovation complète d’appartement', steps: [
      lot('Préparation', 'Préparation et démolition', 'Protéger les lieux, organiser les déposes, réaliser les démolitions prévues et évacuer les gravats.'),
      lot('Gros œuvre intérieur', 'Maçonnerie et cloisons', 'Reprendre les cloisons, les plafonds et les supports selon le projet.'),
      lot('Plomberie', 'Plomberie et sanitaires', 'Reprendre les réseaux, équiper les pièces d’eau et contrôler les raccordements.'),
      lot('Électricité', 'Électricité et éclairage', 'Reprendre les circuits et appareillages, installer les éclairages et vérifier le fonctionnement.'),
      lot('Revêtements et menuiserie', 'Sols et menuiseries', 'Préparer et poser les sols, plinthes, seuils et menuiseries intérieures prévus.'),
      lot('Finitions', 'Peinture et finitions', 'Préparer les surfaces, peindre et réaliser les reprises et contrôles finaux.'),
    ],
  },
  {
    id: 'paint', name: 'Rénovation peinture et murs', steps: [
      lot('Préparation', 'Protection et préparation des supports', 'Protéger les lieux, lessiver, reboucher, enduire et poncer les supports selon leur état.'),
      lot('Peinture', 'Peinture des murs et plafonds', 'Appliquer les couches prévues sur les surfaces préparées.'),
      lot('Finitions', 'Boiseries et finitions', 'Peindre les boiseries si elles sont prévues, faire les retouches et retirer les protections.'),
    ],
  },
  {
    id: 'floor', name: 'Remplacement des revêtements de sol', steps: [
      lot('Préparation', 'Dépose et préparation du sol', 'Déposer le revêtement existant, évacuer les déchets et reprendre le support.'),
      lot('Revêtements', 'Pose du nouveau revêtement', 'Poser la sous-couche si nécessaire et le revêtement retenu pour les pièces concernées.'),
      lot('Finitions', 'Plinthes, seuils et finitions', 'Poser les accessoires, traiter les jonctions et vérifier l’aspect final du sol.'),
    ],
  },
  {
    id: 'ac', name: 'Installation de climatisation', steps: [
      lot('Préparation', 'Préparation de l’installation', 'Valider les emplacements, accès, passages et autorisations nécessaires.'),
      lot('Électricité', 'Alimentation électrique', 'Prévoir les alimentations et protections des équipements, puis vérifier leur conformité.'),
      lot('Installation', 'Pose et raccordements de la climatisation', 'Poser les unités, réaliser les liaisons et prévoir l’évacuation des condensats.'),
      lot('Mise en service', 'Mise en service et contrôle', 'Faire vérifier et mettre en service l’installation par un professionnel habilité.'),
    ],
  },
] as const;

export function projectPlanPayload(rows: ReadonlyArray<PlanStep & { selected: boolean; customTitle?: string }>) {
  return rows.filter(row => row.selected).map(row => ({
    title: row.customTitle?.trim() || row.title,
    description: 'Phase : ' + row.phase + '\n' + row.description,
    template_id: null,
    version: null,
    quantity: null,
    generate: false,
  }));
}
