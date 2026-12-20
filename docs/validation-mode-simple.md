# Validation du mode simple

Le bouton Mode simple / Mode complet choisit l’accueil avec une préférence propre au compte dans ce navigateur. Sans préférence, l’accueil actuel reste inchangé. Le mode simple ne modifie aucun droit d’accès et n’ajoute aucune migration.

- Manager : tâches de chantier en retard, à valider ou ouvertes ; liste des chantiers actifs et détail de leurs tâches.
- Artisan : interventions attribuées, démarrage, photo sur une intervention et fin, avec les droits habituels.
- Les tâches indépendantes réutilisent la liste et l’assignation existantes. Elles restent sans chantier. Leur modèle actuel n’a ni pièces jointes ni validation par le manager : ces actions restent réservées aux tâches de chantier.

## Avant production

Ce changement s'appuie sur le socle V4.1 de develop. Il ne faut pas le publier en promouvant implicitement l'ensemble de develop sur la production historique. Confirmer le périmètre de la bascule et la compatibilité du schéma de destination, sans modifier la base utilisée par la production.

1. Associer une base distincte et jetable à la branche de test, sans données client, y restaurer le socle V4.1 puis créer deux comptes fictifs reliés au même espace.
2. Sur deux sessions distinctes, vérifier l’assignation et la réception d’une tâche indépendante, puis le cycle d’une intervention avec photo et sa validation. Vérifier également l’accès aux seuls chantiers autorisés, et le retour en mode complet.
3. Vérifier la connexion, les parcours existants et la procédure de retour à la version précédente avant la publication.

Le test navigateur automatisé (largeur mobile) vérifie les deux rôles et les principaux parcours contre une API locale fictive. Il ne vérifie pas le stockage photo, l’authentification Supabase réelle ni les règles RLS sur un projet hébergé.
