# Développeur Québec

Application Angular + Firebase destinée à une communauté québécoise de développeuses, développeurs et spécialistes du numérique.

## Version actuelle

`0.6.2` — espace membre, suivi des activités, charte obligatoire et configuration via .env.

## Fonctionnalités principales

- accueil public administrable;
- présentation de la communauté;
- profils publics et privés de membres;
- projets, équipes, liens GitHub et démonstrations;
- propositions de projets et candidatures nominatives;
- tableau de bord « Mon espace »;
- suivi des propositions, candidatures et projets d’un membre;
- modification d’une proposition avant son acceptation;
- retrait d’une candidature encore en attente;
- notifications simples dérivées des changements de statut;
- charte versionnée et obligatoire avant une proposition ou une candidature;
- feuille de route publique;
- gestion administrative des propositions, candidatures, équipes, projets et accueil;
- trois comptes administrateurs avec courriel vérifié;
- gardes Angular et règles Firestore concordantes;
- données de démonstration uniquement en développement;
- production sans sauvegarde locale silencieuse;
- écritures confirmées par Firestore avant affichage d’un succès.

## Projet Firebase

```text
dev-quebec
```

La configuration Web Firebase **n'est jamais committée**. Les valeurs réelles
vivent dans un fichier `.env` à la racine, ignoré par git. Le script
`scripts/sync-env.mjs` génère `src/environments/environment.ts` (également
ignoré) à partir de `.env` avant chaque `start`, `build` et `watch`.

### Première installation

```bash
cp .env-example .env
# remplir les valeurs Firebase dans .env
npm install
npm start
```

`.env-example` documente toutes les variables attendues. Sans `.env`, ou avec
des placeholders `YOUR_*`, le build échoue volontairement avec un message
clair listant les clés manquantes.

## Développement local

```bash
npm install
npm start
```

`npm start` exécute `npm run sync-env` puis `ng serve`. Le serveur de
développement peut utiliser les données fictives et le stockage local pour
faciliter les essais.

## Production

```bash
npm run build:prod
npx firebase-tools deploy --only firestore:rules,firestore:indexes,hosting --project dev-quebec
```

L’index de groupe de collections `interests.userId` permet à chaque membre de retrouver toutes ses candidatures, même lorsque la proposition n’est plus publique.

## Collections Firestore

```text
members/{uid}
projects/{projectId}
projectProposals/{proposalId}
projectProposals/{proposalId}/interests/{uid}
platformFeatures/{featureId}
homepage/current
charterAcceptances/{uid}
```
