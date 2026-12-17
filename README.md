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

## Mise en ligne (environ 30 minutes)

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

    npm test                     # calculs de devis, matériel, redirections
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

### Liste personnelle « À faire »

La page `/a-faire` propose une liste distincte des chantiers. Artisans et managers peuvent créer des lignes depuis leur espace. Chaque compte ne peut lire et modifier que ses propres lignes. Pour l’activer sur une base de recette, appliquer `supabase/migrations/20261217104200_personal_todos.sql` avec le processus de migration de cet environnement. Ce script n’altère aucune table de chantier, de tâches ou de clients.
