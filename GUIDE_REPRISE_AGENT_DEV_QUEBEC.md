# Guide de reprise — Développeur Québec

## État livré

Version fonctionnelle : `0.6.2`.

- Angular 21 standalone.
- Firebase 12.
- Projet Firebase : `dev-quebec`.
- Configuration Firebase via `.env` (ignoré par git) ; `src/environments/environment.ts` est généré par `npm run sync-env` et n'est pas committé.
- Dossier local attendu : `C:\Users\malri\dev-quebec`.
- Administrateurs autorisés : Philippe Malric, Jean-Michael Roberge et Kristian Kastillo, avec adresse vérifiée.
- Les routes d’administration sont protégées par gardes Angular et par les règles Firestore.
- La charte 1.0 est obligatoire avant une proposition ou une candidature.
- Le mode local de démonstration existe seulement avec le serveur de développement Angular.
- Un build de production n’utilise jamais les données fictives ni une sauvegarde locale silencieuse.

## Pages

- `/` accueil;
- `/communaute` mission et fonctionnement;
- `/membres` et `/membres/:id`;
- `/projets` et `/projets/:slug`;
- `/propositions`, `/propositions/nouvelle` et `/propositions/:id/participer`;
- `/mon-espace` tableau de bord personnel;
- `/mon-espace/propositions/:id/modifier` modification d’une proposition appartenant au membre;
- `/charte`;
- `/evolutions`;
- `/connexion`;
- `/profil`;
- `/admin`;
- `/admin/projets/nouveau` et `/admin/projets/:id`.

## Architecture principale

- `src/app/core/auth/admin-accounts.ts` : liste centralisée des administrateurs.
- `src/app/core/auth/auth.guards.ts` : gardes membre et administrateur.
- `src/app/core/community/charter.guard.ts` : exige la version courante de la charte.
- `src/app/core/community/community.models.ts` : modèles métier et version courante de la charte.
- `src/app/core/community/community.service.ts` : chargement filtré, écritures confirmées, suivi personnel, candidatures, projets, équipes et charte.
- `src/app/features/member-space/` : tableau de bord du membre.
- `firestore.rules` : confidentialité, rôles, charte obligatoire et retrait contrôlé des candidatures.
- `firestore.indexes.json` : index de groupe de collections pour retrouver les candidatures d’un membre.
- `OUTILS/GENERER_ETAT_PROJET.ps1` : produit le ZIP d’état à transmettre avant un nouveau correctif.

## Comportement du tableau de bord

- Le membre voit ses propositions publiques et privées.
- Une proposition reste modifiable par son auteur avec les statuts brouillon, soumise, à analyser ou informations demandées.
- Le membre voit toutes ses candidatures grâce à une requête `collectionGroup` sur `interests`.
- Une candidature en attente peut être retirée; une candidature acceptée ou refusée reste visible dans l’historique.
- Les projets sont associés au membre à partir de `teamMemberIds`.
- Les alertes sont dérivées des statuts existants; aucune collection de notifications n’est encore créée.

## Priorités suivantes

1. Ajouter les candidatures directement aux projets déjà créés.
2. Ajouter un canal de communication et les rôles recherchés sur chaque projet.
3. Ajouter la gestion et la suspension des membres dans l’administration.
4. Ajouter les champs de licence, propriété, modèle commercial et canal de contribution aux projets.
5. Préparer le dépôt GitHub, la licence du code et le guide de contribution.
6. Finaliser les tests des parcours critiques et l’accessibilité mobile.

## Validation facultative

```powershell
Set-Location -LiteralPath "C:\Users\malri\dev-quebec"
npm.cmd run build:prod
npm.cmd test -- --watch=false
```
