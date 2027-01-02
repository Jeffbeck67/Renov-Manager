# Réception des travaux sur smartphone · RenovManager 4.3

## Ouvrir la visite

Le bouton **Mes chantiers** est visible en haut de l’espace manager, y compris en mode simple. Sur une fiche chantier, toucher **Réception**. En mode simple, ouvrir **Chantiers**, puis le chantier souhaité. Le menu général **Réception** affiche les chantiers avec les travaux terminés en tête. Choisir **Ouvrir la réception** sur la ligne correspondante.

Le premier clic prépare un brouillon daté du jour en France. Les clics suivants rouvrent le document existant. Ils ne créent aucune signature. Pour une nouvelle visite après un refus, utiliser **Nouvelle réception**. Les visites précédentes restent accessibles sous **Visites et réserves**.

## Relire et signer

1. Contrôler le chantier, les coordonnées disponibles, les travaux terminés, la date et les observations. Utiliser les flèches en haut du PDF pour lire les pages suivantes, **Agrandir** pour zoomer ou **Ouvrir le PDF** pour afficher le document dans un autre onglet.
2. Si nécessaire, choisir **Modifier la visite** ou **Ajouter une réserve** avant de signer. Une réserve accepte une description, une échéance et une photo. Les photos sont réduites sur le téléphone avant envoi, dans la limite de six photos par réception.
3. Choisir la décision. Sans réserve ouverte, la réception sans réserve est possible. En présence d’une réserve ouverte, la réception avec réserves est proposée. Le refus est disponible dans les deux cas.
4. Vérifier les deux noms, puis toucher **Signature du client**. Confier le téléphone au client pour tracer son geste et le valider. Répéter avec **Signature de l’artisan**. On peut effacer le tracé, le refaire ou annuler. Changer la décision ou un nom efface les deux signatures.
5. Après relecture, cocher la confirmation, puis **Enregistrer la réception signée**. Si les données ont changé depuis l’ouverture, recharger le document et le relire avant de signer de nouveau.
6. Télécharger le PDF. Sur les appareils qui autorisent le partage de fichiers, **Partager** ouvre le menu du téléphone. Aucun envoi au client n’est automatique. En cas de coupure de réseau, rouvrir la visite pour contrôler son état.

La signature est un tracé tactile. Le serveur conserve un instantané figé comprenant les observations, les travaux, les réserves et leurs photos, la décision, les noms, les tracés, une empreinte du contenu et la date d’enregistrement. Le PDF est produit à partir de cet instantané. Les PV signés avant la version 4.3 conservent leur ancienne présentation.

## Suivre et clôturer

Les levées de réserves se font dans **Visites et réserves** et laissent le document signé intact. Une signature ne déplace pas automatiquement le chantier dans les archives. Une fois toutes les tâches terminées et validées et toutes les réserves levées, ouvrir la dernière réception acceptée et confirmer **Clôturer le chantier**. Une visite refusée, une visite plus récente ou un autre brouillon en attente empêche cette clôture.

## Installation technique

Sur une base V4.2 à jour, appliquer une seule fois la migration `20270101210753_mobile_reception.sql` avant le déploiement du code. Elle ajoute une colonne facultative pour les photos, deux fonctions d’ouverture et de clôture sous les droits du manager, un contrôle du nombre de photos et une nouvelle définition de la fonction de préparation des PV. Aucun ancien dossier signé n’est réécrit. Les projets de test et de production doivent rester distincts.

Les tests sont exécutables avec `npm run typecheck`, `npm run build`, `npm --prefix tests/db/reconstruction test` et le scénario navigateur sur API locale fictive indiqué dans le workflow du dépôt. Les gestes tactiles du test sont simulés dans Chromium. Un test physique de la prise de vue et du partage reste utile selon le téléphone utilisé.
