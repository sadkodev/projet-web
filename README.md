# Développeur Québec

Application Angular + Firebase destinée à une communauté québécoise de développeuses, développeurs et spécialistes du numérique.

## Version actuelle

`0.6.0` — espace membre, suivi des activités et charte obligatoire.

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

La configuration Web Firebase réelle demeure dans :

```text
src/environments/environment.ts
```

## Développement local

```powershell
Set-Location -LiteralPath "C:\Users\malri\dev-quebec"
npm.cmd install
npm.cmd start
```

Le serveur de développement peut utiliser les données fictives et le stockage local pour faciliter les essais.

## Production

```powershell
Set-Location -LiteralPath "C:\Users\malri\dev-quebec"
npm.cmd run build:prod
npx.cmd firebase-tools deploy --only firestore:rules,firestore:indexes,hosting --project dev-quebec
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
