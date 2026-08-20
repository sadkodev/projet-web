# GitHub Actions — meilleures pratiques (référence)

Exemples concrets pour un projet Angular + Firebase comme `dev-quebec`.
La source d'autorité reste la documentation officielle :
https://docs.github.com/en/actions/learn-github-actions

## 1. Principe de moindre privilège

### 1.1 Désactiver toutes les permissions par défaut

Toujours déclarer `permissions: {}` au niveau du workflow, puis rouvrir
uniquement ce que chaque job nécessite.

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

# Aucune permission par défaut.
permissions: {}

jobs:
  build:
    runs-on: ubuntu-latest
    # Le job de build n'a besoin que de lire le dépôt.
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v6
      - run: npm ci
      - run: npm run build:prod
```

### 1.2 Rouvrir par job, jamais au niveau du workflow

| Job | permissions minimales |
|---|---|
| `build` / `test` | `contents: read` |
| `deploy` | `contents: read`, `id-token: write` (OIDC), `deployments: write` |
| `release` | `contents: write` (pour créer un tag/release) |
| `attestations` | `attestations: write`, `id-token: write`, `contents: read` |

## 2. Pin des versions d'actions

### 2.1 Jamais `@main` ou `@latest`

```yaml
# MAUVAIS — la branche peut bouger et introduire une régression ou un hack.
- uses: actions/checkout@main
- uses: actions/setup-node@latest

# ACCEPTABLE — tag de version majeure.
- uses: actions/checkout@v6
- uses: actions/setup-node@v7

# IDÉAL — SHA complet + commentaire avec la version.
- uses: actions/checkout@b4ffde65f46336ab88eb53be808477a3936bae11 # v6.2.0
- uses: actions/setup-node@1e60f628b956f064a31a57c3f8576f7d57d4f7e2 # v7.0.0
```

Le SHA protège contre la compromission du tag : un attaquant qui volerait
la clé de release ne pourrait pas remplacer le code référencé par un SHA.

### 2.2 Auditer les actions tierces

- Privilégier les actions maintenues par `actions/*` ou vérifiées par GitHub.
- Pour une action tierce, relire le code avant de l'utiliser et la piner
  par SHA.
- Activer la restriction dans les paramètres du dépôt :
  *Settings → Actions → General → Allow select actions and reusable workflows*.

## 3. Secrets

### 3.1 Ne jamais logger un secret

```yaml
- name: Build
  env:
    FIREBASE_API_KEY: ${{ secrets.FIREBASE_API_KEY }}
  run: |
    # Jamais de `echo $FIREBASE_API_KEY` ni de `set -x` avec un secret.
    npm run sync-env
    npm run build:prod
```

GitHub masque automatiquement les valeurs déclarées dans `secrets.*` dans
les logs, mais pas si on les écrit dans un fichier d'output ou un message
d'erreur non géré.

### 3.2 Utiliser des environnements pour le déploiement

```yaml
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    # Les secrets de l'environnement `production` ne sont exposés
    # qu'à ce job, et seulement après approbation manuelle si configurée.
    concurrency: production
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v7
        with:
          node-version: '22'
          cache: 'npm'
      - run: npm ci
      - run: npm run build:prod
      - run: npx firebase-tools deploy --only hosting
        env:
          FIREBASE_TOKEN: ${{ secrets.FIREBASE_TOKEN }}
```

### 3.3 OIDC plutôt que tokens longue durée (Firebase/GCP)

Pour déployer sur Firebase via Workload Identity Federation (recommandé
au lieu d'un `FIREBASE_TOKEN` statique) :

```yaml
permissions:
  contents: read
  id-token: write  # requis pour OIDC

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v6
      - uses: google-github-actions/auth@v3
        with:
          workload_identity_provider: projects/123/locations/global/workloadIdentityPools/gh/providers/gh
          service_account: github-cd@dev-quebec.iam.gserviceaccount.com
      - uses: google-github-actions/setup-gcloud@v3
      - run: npx firebase-tools deploy --only hosting
```

Aucun secret statique à stocker dans GitHub : la confiance vient de l'OIDC.

## 4. Concurrency

Annuler les runs obsolètes d'une même branche pour économiser les minutes
et éviter les déploiements en parallèle.

```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}
```

Pour le déploiement, ne JAMAIS annuler un run en cours :

```yaml
jobs:
  deploy:
    concurrency:
      group: production
      cancel-in-progress: false
```

## 5. Cache des dépendances

`setup-node` intègre le cache npm — pas besoin d'une étape manuelle.

```yaml
- uses: actions/setup-node@1e60f628b956f064a31a57c3f8576f7d57d4f7e2 # v7.0.0
  with:
    node-version: '22'
    cache: 'npm'
    cache-dependency-path: package-lock.json
- run: npm ci
```

Pour le cache Angular :

```yaml
- uses: actions/cache@v5
  with:
    path: .angular/cache
    key: ${{ runner.os }}-angular-${{ hashFiles('package-lock.json') }}
    restore-keys: |
      ${{ runner.os }}-angular-
```

## 6. Fail-fast et timeouts

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    timeout-minutes: 15   # éviter un job qui tourne indéfiniment
    strategy:
      fail-fast: true     # arrêter la matrice au premier échec
      matrix:
        node-version: ['20', '22']
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v7
        with:
          node-version: ${{ matrix.node-version }}
          cache: 'npm'
      - run: npm ci
      - run: npm test -- --watch=false
```

## 7. Sécurité du runner

- Préférer `ubuntu-latest` (runner hébergé) aux runners self-hosted pour
  les dépôts publics : un runner self-hosted peut être compromis par une
  PR malveillante.
- Si self-hosted obligatoire : utiliser des runners éphémères (Actions
  Runner Controller) et ne JAMAIS réutiliser un runner entre dépôts
  public et privé.

## 8. Anti-patterns à éviter

| Anti-pattern | Pourquoi c'est dangereux |
|---|---|
| `uses: actions/checkout@main` | La branche peut être compromise. |
| `run: echo ${{ secrets.X }}` | Le secret apparaît en clair dans les logs. |
| `permissions: write-all` | Le job peut pousser du code ou modifier les secrets. |
| `FIREBASE_TOKEN` statique | Si fuité, accès complet au projet Firebase. Préférer OIDC. |
| `pull_request_target` sans filtrer l'auteur | Exécute avec un token en écriture sur le dépôt, peut être exploité par une PR externe. |
| Secrets dans `env` du workflow | Disponibles à tous les jobs ; préférer les environnements. |
| `ACTIONS_ALLOW_UNSECURE_COMMANDS: true` | Désactive des protections critiques. |

## 9. Workflow type pour `dev-quebec`

Voir `.github/workflows/ci.yml` (workflow CI complet avec build, tests,
sécurité et déploiement conditionnel).
