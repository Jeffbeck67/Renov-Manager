# Suivi de chantiers

Application web (Next.js + Supabase), utilisable sur ordinateur et téléphone.

## Fonctions
Chantiers et étapes · tâches (priorité, dates, durée, métier, intervenant, statut) · checklist matériel générée selon le métier ·
documents et liens par tâche · photos par étape · métré · devis (HT / TVA / TTC, impression PDF) ·
PV de réception avec réserves · équipe et invitations par lien · isolation des données par entreprise (RLS).

## Rôles
| Action | Manager | Intervenant |
|---|---|---|
| Voir chantiers, tâches, métré, photos, PV | oui | oui |
| Créer / modifier chantiers, tâches, métré, PV, équipe | oui | non |
| Changer le statut et pointer le matériel | oui | sur ses tâches |
| Ajouter photos, documents, liens | oui | oui |
| Devis | oui | invisibles |

Un compte appartient à une seule entreprise.

## Mise en ligne

**Attention :** la procédure historique ci-dessous concerne le schéma initial,
pas la préversion V4.1. Pour la V4.1, voir le
[socle, diagnostic et procédure de reconstruction](docs/diagnostic-reconstruction-v41.md).
Ne lancez pas la réparation historique des migrations sur une base V4.1.

### 1. Supabase (base de données et comptes)
1. Créez un projet sur https://supabase.com.
2. **SQL Editor** : collez tout le contenu de `supabase/migrations/0001_init.sql`, puis **Run** (une seule fois).
3. Notez l'URL du projet et la clé **publishable** (Project Settings > API). N'utilisez jamais la clé secrète ici.

### 2. GitHub et Vercel (le site)
1. Mettez ce dossier dans un dépôt GitHub (privé).
2. Sur https://vercel.com : **Add New > Project**, choisissez le dépôt.
3. Ajoutez les variables d'environnement de `.env.example`. `NEXT_PUBLIC_SITE_URL` = l'adresse Vercel du site.
4. **Deploy**. Si vous changez une variable ensuite, relancez un déploiement.

### 3. Réglages Supabase indispensables
1. **Authentication > URL Configuration** : *Site URL* = l'adresse du site ; *Redirect URLs* = `https://votre-site/**`.
2. **E-mails** : le service d'envoi intégré de Supabase n'écrit qu'aux membres de votre équipe Supabase et est très limité
   (voir https://supabase.com/docs/guides/auth/auth-smtp). Configurez votre propre **SMTP** avant d'inviter des personnes.

Premier usage : créez votre compte, nommez votre entreprise, puis invitez l'équipe depuis **Équipe**.

## Sur votre ordinateur
Node.js 22 ou plus.

    cp .env.example .env.local   # puis remplissez les valeurs
    npm install
    npm run dev                  # http://localhost:3000

## Tests

    npm test                     # calculs de devis, matériel, redirections\n    npm ci --prefix tests/db/reconstruction --ignore-scripts\n    npm --prefix tests/db/reconstruction test   # socle V4.1, base en mémoire
    DATABASE_URL=postgres://... npm run test:db   # sécurité, sur une base PostgreSQL VIDE et jetable
    npm run typecheck && npm run build

## Déploiement automatisé
- **Site** : Vercel redéploie à chaque envoi sur `main`.
- **Tests** : GitHub Actions (`.github/workflows/ci.yml`) les lance à chaque envoi.
- **Base de données** (facultatif) : dans GitHub, ajoutez la variable `DEPLOY_DB=true` et les secrets
  `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_ID`. Comme la première migration a été passée à la main,
  exécutez une fois : `npx supabase link --project-ref <id>` puis `npx supabase migration repair --status applied 0001`.
  Chaque évolution du schéma va ensuite dans un nouveau fichier `supabase/migrations/0002_....sql`.

## Limites actuelles
- Les invitations produisent un lien à transmettre vous-même (pas d'envoi automatique).
- Le lien « mot de passe oublié » doit être ouvert dans le navigateur qui l'a demandé.
- Devis et PV sont des modèles : faites vérifier les mentions légales obligatoires de votre pays avant usage réel.
- Pas de mode hors connexion ; 15 Mo maximum par fichier.

Les listes de matériel se modifient dans `lib/materials.ts`.

### Tâches indépendantes « À faire »

Artisans et managers peuvent créer une tâche sans chantier depuis `/a-faire`. Un titre suffit. Avec « Assigner et planifier », le créateur peut l’assigner à un membre actif d’une équipe commune ou à une fiche artisan active de cette équipe, et/ou réserver un créneau (heure de Paris). La fin ou la durée est calculée. Une tâche non assignée reste privée. Une tâche assignée sur une fiche reste visible seulement par le créateur jusqu’au rattachement d’un compte actif autorisé dans l’équipe. Les deux peuvent la cocher ; seul le créateur peut la modifier ou la supprimer.

Sur le schéma Renov Manager actuel (avec `memberships` et `workspaces`), appliquer la migration `*_independent_task_planning.sql` après `20261217104733_personal_todos.sql`. Les tâches existantes sont conservées et aucune table de chantier n’est modifiée. Le schéma historique `0001_init.sql` seul ne suffit pas à réinstaller le site actuel.

### PV de réception signé

Depuis **Réception**, « Signer / PV signé » permet au client et au manager de relire la réception et de tracer leurs signatures au doigt ou à la souris. L'enregistrement est réservé à un manager actif du chantier. La décision et les réserves sont conservées dans une copie figée, même si les réserves sont ensuite levées dans le dossier. Le PDF signé est téléchargeable par les managers du chantier ; le PDF brouillon reste disponible séparément.

Appliquer la migration `*_reception_signed_records.sql` au schéma actuel, avant le déploiement de cette interface. Les anciens PV ne sont pas modifiés. La préversion n'envoie aucun e-mail automatique et la signature tactile ne doit pas être présentée comme une signature qualifiée.

L’assistant accepte la dictée en français lorsqu’elle est prise en charge par le navigateur, ou via le clavier du téléphone. La préparation manuelle reste disponible si l’analyse IA est indisponible. L’analyse peut utiliser le fournisseur IA déjà configuré ; elle ne se lance pas automatiquement.

L’ajout de photos propose l’appareil photo et les fichiers du téléphone. Les images sont réduites à deux mégapixels par défaut ; JPEG, PNG et WebP peuvent être conservés à l’identique jusqu’à 5 Mo. Les HEIC nécessitent un navigateur capable de les lire pour les convertir en JPEG.

Depuis **Archives**, le ZIP contient les données du chantier, les photos accessibles lorsque demandées et les PDF de réception signés disponibles. Il ne contient pas les fichiers externes et ne remplace pas une sauvegarde de la base.

### Pilote e-mail des PV de réception : manager uniquement

La migration `*_reception_manager_delivery.sql` ne programme aucun envoi pour les PV existants. Une nouvelle signature peut créer, dans la même transaction, une demande pour l'adresse confirmée du compte manager qui signe. Après signature, l'application tente de remettre le PDF au transporteur e-mail et affiche son état. L'acceptation par le transporteur ne prouve pas la réception. Aucun e-mail client, Cc ou Bcc.

Désactivé par défaut et bloqué par le code en production. Pour un pilote expressément autorisé, configurer uniquement la préversion de la branche voulue : `RENOV_PV_MAIL_ENABLED=manager-only`, `RENOV_PV_TEST_MANAGER_EMAIL` (adresse exacte du compte pilote), `RENOV_PV_MAIL_FROM` (expéditeur vérifié), `RESEND_API_KEY` et `SUPABASE_SERVICE_ROLE_KEY`. Les deux clés restent dans les variables secrètes du serveur, sans préfixe public. L'application contrôle l'adresse du manager et ses droits avant toute tentative. Les relances réutilisent la même clé d'idempotence dans la fenêtre du fournisseur ; au-delà, vérifier manuellement le statut au lieu de renvoyer en aveugle.

### Pilote Gmail : configuration du propriétaire

La préversion peut utiliser l'API Gmail plutôt que Resend. Dans Google Cloud, activer Gmail API, limiter les utilisateurs de test au compte pilote, puis créer un client OAuth « Application Web ». Enregistrer cette URI de redirection exacte (sans barre finale) : `https://renovmanager-git-develop-test-claude5.vercel.app/api/reception-gmail`. Les seuls droits demandés sont l'identité et l'adresse du manager, plus l'envoi Gmail (`gmail.send`), sans lecture de boîte. Conserver le consentement en mode test pour le pilote ; Google peut imposer une reconnexion au bout de sept jours.

Sur Vercel, cibler seulement la préversion de la branche `develop` : `RENOV_PV_MAIL_ENABLED=gmail-manager-only`, `RENOV_PV_TEST_MANAGER_EMAIL`, `RENOV_PV_GOOGLE_REDIRECT_URI`, `RENOV_PV_GOOGLE_CLIENT_ID`, `RENOV_PV_GOOGLE_CLIENT_SECRET`, `RENOV_PV_GMAIL_KEY` (32 octets aléatoires encodés en 64 caractères hexadécimaux, dédiés au chiffrement des autorisations) et `SUPABASE_SERVICE_ROLE_KEY`. Saisir les secrets uniquement dans l'environnement serveur ; ne jamais les coller dans le dépôt ou le chat.

Après déploiement, ouvrir `/reception-gmail` depuis la préversion et autoriser Google avec le même compte vérifié que celui du manager. Le jeton de renouvellement est chiffré et réservé au serveur ; la connexion est révocable. Le PV est envoyé de ce Gmail à ce même compte seulement. Une signature seule n'autorise aucun envoi si l'option n'a pas été confirmée. Un résultat Gmail incertain n'est jamais relancé automatiquement : vérifier d'abord le dossier Messages envoyés.

Les six modèles de chantier proposent trois à six tâches principales (quatre pour une salle de bain). Les sous-étapes restent dans la description du lot ; elles ne génèrent ni tâche séparée, ni durée ou liste de matériel automatique. Les tâches du catalogue technique restent disponibles séparément lorsqu’un métré est utile.

### Parcours navigateur (données jetables uniquement)

Les tests Playwright couvrent la création d’un client depuis un chantier, les modèles
salle de bain et personnalisé, la persistance du statut et les deux parcours artisan.
Ils exigent un serveur HTTP local et refusent les adresses de déploiements distants.

```sh
npx playwright install chromium --only-shell
node tests/e2e/fixture.mjs
```

Dans un autre terminal :

```sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3101 \
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=fixture-only \
NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3100 \
npm run dev -- --hostname 127.0.0.1 --port 3100
```

Dans un troisième terminal :

```sh
RENOV_E2E_DISPOSABLE=yes RENOV_E2E_MANAGER_EMAIL=manager@example.test \
RENOV_E2E_MANAGER_PASSWORD=fixture-only npm run test:e2e
```

La fixture simule l’API ; elle ne vérifie ni les droits ni les transactions PostgreSQL.
Pour tester une base réelle, reliez l’instance locale à une base **isolée et jetable**,
préparez un manager fictif déjà rattaché à un espace et passez ses identifiants de test.
N’utilisez jamais de base ni de compte réels, et désactivez les envois externes.
