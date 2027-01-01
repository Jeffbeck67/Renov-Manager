# Reconstruction de la base Renov Manager V4.1 (audit F01)

Le schéma historique `supabase/migrations/0001_init.sql` ne permet pas de
réinstaller la préversion actuelle. Il crée `companies` et non
`workspaces` ni `memberships`. Après les stubs et la migration
`20261217104733_personal_todos.sql`, exécuter
`20261217140055_independent_task_planning.sql` échoue avec PostgreSQL
`42P01` (`relation "public.workspaces" does not exist`). Le test historique
`npm run test:db` ajoute un faux socle dédié aux tests des tâches : son
succès n'atteste pas une restauration de l'application actuelle.

Catalogue du projet Renov Manager de Stockholm : PostgreSQL 17.12 ;
24 tables métier dans `public`, toutes avec RLS ; 68 politiques et
15 déclencheurs non internes dans ce schéma ; deux politiques dans
`storage`. Les six RPC suivantes sont présentes : `create_invited_collaborator`,
`prepare_artisan_invite`, `create_project_plan`, `save_project_with_client`,
`create_typed_task_v2` et `artisan_advance_task`.
L'historique contient les migrations d'invitation et de projet de décembre
ainsi que les migrations récentes suivies dans Git, mais pas le socle complet.
Aucune ligne métier ni secret ne sont requis pour obtenir ce constat.

**Constat historique avant la séparation des environnements en V4.2** — voir le [guide actuel](version-4.2.md). À la date du diagnostic, la configuration Vercel
vérifiée pour `develop` indique le même projet Supabase que pour la production,
sans surcharge propre à la branche. La capture du catalogue a été faite en
lecture seule. Ne pas essayer les parcours modifiant des données sur cette
préversion tant qu'elle n'a pas une base dédiée avec des données fictives.

## Socle versionné et vérification locale

Le [socle V4.1](../supabase/baselines/v41.schema.sql) contient uniquement
la définition des objets : 25 tables applicatives (24 publiques avec RLS +
une privée), 60 fonctions, 139 contraintes, 15 index hors contraintes,
15 déclencheurs, et 70 politiques (68 métier et 2 Storage). Les droits
d'objet et de colonne sont repris séparément, notamment `UPDATE` sur
`tasks.validated_at` mais pas sur `validated_by` ni sur `version` pour
`authenticated` ; le déclencheur s'occupe de ces derniers.
Les objets appartenaient à `postgres`, et le socle doit aussi être
appliqué par ce rôle sur une cible neuve. Les extensions `pgcrypto` et
`uuid-ossp` sont déclarées ; les rôles et les schémas gérés Auth/Storage
doivent déjà être fournis par Supabase avant l'import. Sont exclus :
données, métadonnées utilisateur, paramètres d'authentification,
buckets/fichiers, secrets, extensions d'observabilité et privilèges
par défaut de la plateforme. Les droits à la création de nouveaux objets
restent à contrôler dans les migrations suivantes.

Le test embarqué ne lit aucune variable de connexion :

```sh
npm ci --prefix tests/db/reconstruction --ignore-scripts
npm --prefix tests/db/reconstruction test
```

Le test reconstruit le schéma sous PostgreSQL 17 en mémoire (PGlite épinglé),
puis vérifie avec des données fictives la création d'un artisan sans
compte, le client créé depuis le chantier, quatre macro-tâches de salle
de bain, le retour arrière complet sur erreur, le refus des doublons et
des références client inter-espaces, la réouverture et le versionnement
des tâches, et l'arrondi du devis. Les stubs Auth/Storage ne remplacent
pas un test de la pile Supabase complète, des invitations, du courrier
ni des fichiers. Le socle est à utiliser hors de `supabase/migrations`
pour ne pas qu'un déploiement l'applique à une base existante.

## Procédure pour actualiser ou valider le socle

1. Vérifier la référence du projet Supabase de **préversion** dans les
   paramètres du déploiement Vercel. Ne rien pousser vers Supabase et ne
   pas lancer `db reset`, `db push` ni `migration repair` à distance.
2. Sur un poste autorisé, utiliser un client `pg_dump` de la version majeure
   du serveur ou plus récent. Fournir l'identification de connexion dans
   un service local libpq et le secret via un mécanisme local, sans
   l'inscrire dans le dépôt, le terminal partagé ou une commande publique.
   Capturer uniquement les schémas applicatifs :
   `PGSERVICE=renov-preview-readonly pg_dump --schema-only --schema=public --schema=private --file=/chemin/prive/renov-v41.sql`.
   Conserver règles RLS, droits, déclencheurs, fonctions, contraintes et
   index ; ne pas passer `--no-acl`. Ne pas inclure les données, le coffre,
   les identifiants de connexion ou les secrets intégrés aux définitions.
   Avant de versionner, relire les littéraux, commentaires, propriétaires
   et configurations ; si un secret est présent, ne pas publier le fichier.
3. Compléter uniquement les personnalisations déposées sur les schémas gérés
   (`auth` et `storage`), ainsi que la configuration déclarative minimale
   des buckets et extensions réellement utilisés. Ne pas exporter les comptes,
   sessions, objets, jetons et données ; ne pas remplacer les schémas gérés
   par un dump de production. Vérifier aussi les publications Realtime si
   elles sont utilisées.
4. Restaurer sur un nouveau Supabase local et jetable, jamais sur une base
   hébergée. Arrêter au premier échec SQL (`psql -v ON_ERROR_STOP=1`).
   Comparer les signatures RPC, tables, contraintes, index, droits,
   politiques et déclencheurs avec la source avant de promouvoir la capture.
   Tester avec deux espaces et des identités fictives : création d'un client
   et d'un chantier, refus du rattachement à un autre espace, quatre tâches
   de salle de bain, création et affectation d'une tâche, cycle Artisan /
   Manager, devis et PV. L'application doit utiliser l'URL et la clé publique
   locales, sans transporteur e-mail réel.
5. Le socle versionné est un **point de départ** pour un environnement neuf,
   pas une migration à exécuter contre l'environnement existant. Ne pas lui
   superposer les anciennes migrations déjà incorporées. Toute transition
   de l'historique de migrations des bases existantes doit être traitée
   séparément et vérifiée avant sa mise en place.

## Complément local du 1er janvier 2027

Pour une **base neuve isolée**, après le socle V4.1, charger dans l’ordre

1. `supabase/baselines/v41.translation.sql` pour le quota de traduction déjà en ligne.
2. `supabase/migrations/20261231172244_voice_plan_idempotent.sql` pour les créations confirmées.
3. `supabase/migrations/20270101160213_material_checklists.sql` pour les six listes des managers.

Le test de reconstruction effectue ces étapes en mémoire. Avant les checklists, on
retrouve 24 tables publiques et 3 privées, 70 politiques publiques et Storage, et
63 routines applicatives. Ces totaux ne prouvent pas l’identité intégrale des schémas.

Sur un schéma existant où les deux premières étapes figurent déjà au catalogue,
seule la troisième est nouvelle. Vérifier les prérequis sur une copie isolée et
appliquer uniquement la migration manquante après validation. Aucune donnée
d’inventaire n’est préremplie. Pour revenir en arrière, rétablir la version
précédente de l’interface compatible avec V4.1 et conserver la table et ses lignes.
