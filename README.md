# AWW — consultation

Lecteur de graphiques précalculés, avec zoom, historique complet et gestes tactiles.
Ce dépôt contient uniquement le lecteur, ses résultats affichables et le nécessaire
à leur déploiement sur GitHub Pages. Aucun moteur financier ni fichier d'import.

## Actualiser

Remplacer **`consultation.zip`** à la racine par le nouvel export de consultation.
GitHub Actions vérifie le contenu, puis publie la version validée.
Les calculs et imports de nouvelles données sont effectués sur le poste de travail.

Pour le premier déploiement, choisir **GitHub Actions** dans Settings → Pages.
Les dates disponibles sont affichées dans le lecteur. Les résultats et cours
visibles sont publics et récupérables ; ils ne constituent pas un stockage privé.

## Publication par Release

La migration est qualifiée via **Actions → AWW — consultation uniquement**.
Le mode `qualifier` vérifie le ZIP et construit l’artefact Pages. Le mode
`deployer` publie depuis `main`, après validation, à la même adresse.
L’identifiant de l’asset, le SHA-256 du ZIP complet et un identifiant unique de
demande sont requis. Les deux exports confirmés les plus récents restent dans
la Release `aww-consultation-assets`. Pour restaurer un export conservé,
relancer le workflow sur `main` avec son identifiant et son SHA-256.

`lecteur/` versionne les fichiers statiques de la consultation vérifiée.
Le déploiement utilise les fichiers de l’export validé, où le lecteur,
le catalogue et les résultats sont cohérents entre eux.
