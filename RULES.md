# Règles de sécurité — Développeur Québec

Ce document synthétise les règles de sécurité applicables au projet `dev-quebec`.
La source de vérité reste `firestore.rules` (Cloud Firestore) et
`src/app/core/config/firebase.config.ts` (configuration Web). Le présent fichier
est une référence rapide pour les contributeurs et les audits.

## 1. Principes directeurs

1. **Défense en profondeur** — les contrôles existent à trois niveaux :
   les gardes Angular (`authGuard`, `adminGuard`, `charterGuard`), les règles
   Firestore et la validation des données côté service.
2. **Refus par défaut** — toute collection non explicitement autorisée est
   interdite (`allow read, write: if false`).
3. **Propriété vérifiée** — un membre ne peut écrire que ses propres
   documents ; un administrateur ne peut agir qu'avec un courriel vérifié
   présent dans la liste autorisée.
4. **Charte obligatoire** — aucune proposition ni candidature n'est acceptée
   tant que la version courante de la charte n'est pas acceptée.
5. **Aucune donnée locale en production** — le mode démonstration et le
   stockage local sont réservés au serveur de développement Angular.

## 2. Secrets et configuration

| Élément | Règle |
|---|---|
| Fichier `.env` | ignoré par git, contient les clés Firebase réelles. |
| `src/environments/environment.ts` | généré par `npm run sync-env`, ignoré par git. |
| `.env-example` | committé, ne contient que des placeholders. |
| Clés Firebase Web | protégées par restriction de referer dans Google Cloud Console et par App Check. |
| Detection placeholders | `YOUR_`, `YOUR-`, `replace-with`, `xxxx`, `00000000` => build bloqué. |
| Clés invalides | `firebaseConfigStatus()` retourne les clés manquantes et un message en français. |

Règle absolue : **ne jamais committer une clé réelle**. Si une fuite est
détectée, rotter la clé dans Firebase Console et purger l'historique git avec
`git filter-repo`.

## 3. Authentification

- Fournisseurs autorisés : Google, courriel/mot de passe, anonyme (dev only).
- Un compte administrateur doit satisfaire **les trois conditions** :
  1. courriel présent dans `ADMIN_ACCOUNTS` ;
  2. `email_verified == true` dans le jeton Firebase ;
  3. compte non anonyme et non démonstration.
- La fonction `isAdmin()` de Firestore vérifie ces conditions côté serveur.
- La fonction `isAuthorizedAdminEmail()` côté Angular est un double contrôle
  ; les règles Firestore restent l'autorité finale.

## 4. Collections Firestore

### 4.1 `members/{memberId}`
- Lecture : public si `isVisible == true`, sinon propriétaire ou admin.
- Écriture : propriétaire ou admin, schéma `validMember()` requis.
- Suppression : propriétaire ou admin.

### 4.2 `projects/{projectId}`
- Lecture : public sauf projets archivés (admin seulement).
- Écriture : admin uniquement.

### 4.3 `projectProposals/{proposalId}`
- Lecture : proposition publique (`isPublicProposal()`), auteur ou admin.
- Création : auteur connecté, charte acceptée, `authorId == request.auth.uid`,
  schéma `validProposal()` requis.
- Modification auteur : charte acceptée, statut dans
  `['brouillon','soumise','à analyser','informations demandées']`,
  `authorId` et `status` et `interestCount` immuables, champs modifiables
  limités à `title`, `summary`, `problem`, `audience`, `projectType`,
  `technologies`, `skillsNeeded`, `authorName`, `updatedAt`.
- Modification admin : schéma `validProposal()` requis, sinon libre.
- Suppression : admin ou auteur.

### 4.4 `projectProposals/{proposalId}/interests/{userId}`
- Lecture : admin ou propriétaire de la candidature.
- Création : propriétaire, charte acceptée, statut `en attente`,
  `id == proposalId + '_' + userId`, schéma `validParticipation()` requis.
- Mise à jour admin : libre avec schéma valide.
- Retrait par le membre : `en attente` -> `retirée`, seuls `status` et
  `updatedAt` peuvent changer.
- Réouverture par le membre : `retirée` -> `en attente`, `createdAt` doit
  être préservé, champs modifiables limités.
- Suppression : propriétaire ou admin.

### 4.5 `interests` (collection-group)
- Lecture : admin ou propriétaire uniquement. Index `userId` ASCENDING sur
  `COLLECTION_GROUP` déclaré dans `firestore.indexes.json`.

### 4.6 `platformFeatures/{featureId}`
- Lecture : public si `isPublic == true`, sinon admin.
- Écriture : admin uniquement.

### 4.7 `homepage/{documentId}`
- Lecture : publique.
- Écriture : admin uniquement, schéma `validHomepage()` requis.

### 4.8 `charterAcceptances/{userId}`
- Lecture : propriétaire ou admin.
- Création/mise à jour : propriétaire uniquement, clés limitées à
  `userId`, `version`, `acceptedAt`, `version == '1.0'`.
- Suppression : admin uniquement.

### 4.9 `{document=**}`
- Lecture et écriture : **refusées** par défaut.

## 5. Validation des données

Chaque collection impose un schéma strict via `hasOnly([...])` et des
contrôles de type. Toute clé non listée est rejetée. Les énumérations
(`status`, `availability`, `projectType`) sont validées explicitement.

Schémas de référence (cf. `firestore.rules`) :
- `validMember()` — 13 champs autorisés.
- `validProposal()` — 13 champs autorisés + énumération des statuts.
- `validParticipation()` — 11 champs + `id` calculé.
- `validHomepage()` — 9 champs.

## 6. Charte versionnée

- Version courante : `1.0` (`CURRENT_CHARTER_VERSION` dans
  `community.models.ts`).
- La version est codée en dur dans `firestore.rules` (fonction
  `hasAcceptedCurrentCharter()`). Toute modification de version doit
  synchroniser les deux fichiers.
- L'acceptation est stockée dans `charterAcceptances/{uid}` et vérifiée à
  chaque création ou modification sensible.

## 7. Gardes Angular

| Garde | Route protégée | Comportement |
|---|---|---|
| `authGuard` | `/mon-espace`, `/profil`, propositions, participation | redirige vers `/connexion?retour=...` |
| `adminGuard` | `/admin`, `/admin/projets/**` | redirige vers `/connexion` ou `/` |
| `charterGuard` | création/modification proposition, participation | redirige vers `/charte?acceptation=requise&retour=...` |

Les gardes sont des `CanActivateFn` asynchrones ; ils attendent
`auth.waitUntilReady()` avant toute décision.

## 8. Mode développement

- `isDevMode()` active les données fictives et le stockage local.
- Aucune donnée locale n'est persistée en production
  (`clearProductionData()` en cas d'échec Firestore).
- Le compte démonstration est interdit d'accès administrateur
  (`!user.isDemo && !user.isAnonymous`).
- `syncCurrentDataToFirestore()` est bloqué hors mode développement.

## 9. Déploiement

Le déploiement doit inclure les trois composants :

```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes,hosting
```

Les règles et les index doivent rester synchronisés avec le code Angular.
Toute modification de `firestore.rules` doit être accompagnée d'un test des
parcours critiques (connexion, charte, proposition, candidature, admin).

## 10. Audit et rotation

- Vérifier régulièrement les comptes administrateurs dans
  `src/app/core/auth/admin-accounts.ts` et la fonction `isAdmin()` de
  `firestore.rules`.
- Activer App Check (reCAPTCHA Enterprise) pour limiter l'abus des clés Web.
- Restreindre la `apiKey` Firebase par referer HTTP dans Google Cloud Console.
- En cas de compromission : rotter la clé, purger l'historique git,
  notifier les administrateurs et auditer les écritures récentes via
  Cloud Audit Logs.
