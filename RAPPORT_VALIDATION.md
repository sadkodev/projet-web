# Rapport de validation — Développeur Québec v0.6.0

## Périmètre

- ajout de la route protégée `/mon-espace`;
- suivi des propositions, candidatures, projets et activités importantes;
- modification des propositions avant acceptation;
- retrait des candidatures en attente;
- garde de charte sur la création, la modification et les candidatures;
- contrôle équivalent dans les règles Firestore;
- chargement de toutes les candidatures du membre par groupe de collections;
- index Firestore correspondant;
- correction d’un doublon `finally` trouvé dans `community.service.ts`;
- mise à jour de la version et des guides.

## Vérifications réalisées

- JSON valide pour `package.json`, `package-lock.json`, `firebase.json`, `firestore.indexes.json` et `angular.json`;
- syntaxe TypeScript analysée avec le compilateur TypeScript global;
- aucune erreur de syntaxe propre aux fichiers modifiés détectée;
- routes et imports des nouveaux composants présents;
- références à l’ancienne structure locale d’acceptation de la charte retirées;
- règles Firestore vérifiées pour les accolades, les champs autorisés et les transitions de candidatures;
- structure du correctif, installation et restauration simulées sur une copie du projet.

## Limite de l’environnement

Le build Angular complet ne peut pas être exécuté dans l’environnement de préparation : le registre npm interne retourne une erreur 404 pour certaines dépendances transitives, notamment `zod-to-json-schema`. Le build doit être lancé sur l’ordinateur de Philippe après installation.

## Déploiement requis

La version modifie l’application, les règles et les index Firestore. Le déploiement doit donc inclure :

```text
firestore:rules,firestore:indexes,hosting
```
