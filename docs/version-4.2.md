# RenovManager 4.2

## Sur un téléphone

Depuis le tableau de bord, ouvrir **Assistant vocal**. Les quatre vues sont réservées aux managers. Si le compte gère plusieurs espaces, sélectionner l’espace dans l’en-tête avant de commencer.

- **Créer et planifier**. Choisir un chantier existant, un nouveau chantier ou une tâche indépendante. En préparation locale, écrire une tâche par ligne. Pour un nouveau chantier, placer son nom sur la première ligne. Un modèle peut fournir les grandes phases, par exemple « Nouveau chantier cuisine complète ». Pour une analyse en ligne, cocher la case avant de lancer l’analyse. Relire la destination, les dates, les quantités et les affectations avant de confirmer. Une modification décoche la confirmation.
- **Consulter**. Essayer « Qu’est-ce qui bloque le chantier ? », « Charge », « Et demain ? », « Avancement » ou « Camion ». Le filtre de chantier reste actif pendant la conversation. L’inventaire est commun à l’espace. Les priorités suivent le calcul du tableau de bord. Les charges additionnent les estimations des tâches ouvertes par journées de huit heures. Le nombre de tâches sans estimation est indiqué séparément.
- **Documents**. Sélectionner un chantier, y compris archivé, puis chercher une référence, un terme ou une expression. Les résultats renvoient aux devis, aux PV, aux réserves et aux comptes rendus accessibles. Pour retrouver des mots dans un PDF texte, l’ouvrir dans le navigateur. Le fichier est lu sur l’appareil, sans transfert vers le serveur. Seules les pages contenant du texte sont cherchées. Fermer le PDF pour revenir aux documents de l’espace.
- **Compte rendu**. Choisir un chantier et une tâche, dicter ou saisir la note, l’écouter si la synthèse vocale est disponible, corriger puis confirmer. Si la connexion se coupe pendant l’envoi, consulter les notes avant de réessayer.

Le mode **Conversation vocale** enchaîne une question, une réponse lue et une nouvelle écoute. Dire « stop » ou utiliser le bouton d’arrêt. La dictée, la langue et les voix disponibles dépendent de l’appareil. Le navigateur peut traiter la voix via son propre service. Le clavier et les réponses écrites restent utilisables.

## Matériel

Les six listes sont en bas du tableau de bord et de la page Matériel. Les articles de protection proposés s’ajoutent volontairement. Relever le contenu réel du camion, du stockage rue de Hapsheim et de chaque garage. Une case vide indique une vérification à faire. Les quantités sont du texte libre. Aucun mouvement de commande n’est créé. Les modifications concurrentes sont détectées par version. Actualiser pour revoir les changements effectués depuis un autre appareil.

## Données et limites

Les lectures métier, la recherche par mots et les brouillons locaux passent par l’application sans appel au modèle. Les résultats sont recalculés à la demande, classés puis limités aux douze premiers, avec un total. Restreindre le chantier ou les mots pour affiner. Les PDF locaux doivent contenir du texte, avec au maximum 12 Mo, 100 pages et 1,5 million de caractères extraits. Il n’y a ni OCR ni index documentaire externe.

Le modèle en ligne reçoit le texte saisi et au plus douze candidats pertinents par catégorie, avec références temporaires. Les coordonnées des fiches, signatures et fichiers restent exclus. Éviter les coordonnées dans la dictée. La route utilise Vercel AI Gateway et le modèle configuré dans le code. L’accès dépend des identifiants serveur et de la capacité du fournisseur. L’appel peut entraîner des frais chez le fournisseur. En cas de refus, limite, délai ou réponse inutilisable, l’application affiche le motif et prépare un brouillon local à contrôler.

Une création confirmée utilise la transaction SQL apply_voice_plan. Une demande en attente est conservée dans le stockage de session de l’onglet, par utilisateur et espace, pour une reprise jusqu’à 24 heures. Si le stockage du navigateur est bloqué, la clé de reprise reste en mémoire tant que la page est ouverte. Après un doute, reconfirmer le même brouillon sans le modifier réutilise cette clé. Effacer la demande ne supprime aucun enregistrement.

Le profil et les notifications restent accessibles aux membres connectés par lien direct. Les paramètres entreprise et l’assistant exigent le rôle manager actif. Les contrôles serveur et les politiques de la base s’appliquent aussi aux liens directs.

## Exploitation

- Vérifier les variables NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY sur chaque cible Vercel. Utiliser deux projets Supabase distincts. Les déploiements historiques conservent leurs variables de construction. Éviter toute écriture de test depuis une ancienne URL.
- Sur une base V4.1 déjà à jour avec les quotas et la création vocale idempotente, appliquer uniquement la migration 20270101160213_material_checklists.sql une fois, avant de publier le code. Les numéros de migration enregistrés par le service hébergé peuvent dépendre de la date d’application. Vérifier les objets et l’historique avant toute synchronisation.
- Sur une base Supabase vierge destinée aux tests, utiliser dans l’ordre le socle v41.schema.sql, le complément v41.translation.sql, la migration de création vocale idempotente, puis la migration des checklists. Configurer le stockage privé task-photos, les redirections Auth de l’environnement et des comptes fictifs. Le schéma historique 0001 ne convient pas à la V4.2.
- Pour revenir à une version antérieure, préférer une version compatible avec les espaces et la base V4.1, reconstruite avec les variables de la bonne cible. Conserver les listes et leurs données. Ne pas restaurer le schéma initial des entreprises.
- Contrôler les types, le build et les tests de reconstruction en mémoire avec les commandes du README. Le scénario navigateur utilise deux espaces et des identités fictives. Il ne doit jamais viser l’instance réelle.
