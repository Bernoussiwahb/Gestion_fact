# FactureAI

Application web de gestion de facturation avec assistance IA, développée dans le cadre d'un PFA. Le projet couvre la gestion des clients, articles, catégories TVA, factures, paiements, PDF, tableau de bord analytique et fonctions IA autour du cycle de facturation.

## Aperçu

FactureAI permet à une équipe comptable de créer, suivre, valider et exporter des factures. L'application fonctionne avec Firebase lorsqu'il est configuré, et possède aussi un mode local de démonstration basé sur `localStorage` et JSON Server.

Fonctionnalités principales :

- Authentification avec rôles `admin` et `user`
- Tableau de bord avec KPIs et graphiques
- Gestion des clients
- Gestion des articles et catégories TVA
- Création et modification de factures
- Calcul automatique HT, TVA, remises et TTC
- TVA par catégorie: Informatique, Services, Formation ou catégories personnalisées
- Workflow de validation, rejet, dépôt, encaissement et paiement
- Génération PDF avec logo, signature et QR code
- Export Excel des factures
- Email de relance généré avec IA et envoyé via client mail
- Paramètres entreprise, multi-société et multi-devise
- Assistant IA conversationnel
- Génération de facture depuis texte libre
- Score de fiabilité client

## Stack technique

| Technologie | Utilisation |
| --- | --- |
| React 18 | Interface frontend |
| Material UI | Composants UI et responsive design |
| React Router | Navigation et routes protégées |
| Firebase Auth / Firestore | Authentification et données cloud |
| JSON Server | Données locales de démonstration |
| Claude API | Assistant IA, génération de contenu, analyses |
| jsPDF | Génération des factures PDF |
| Recharts | Graphiques du dashboard |
| Formik + Yup | Formulaires et validation |
| Fuse.js | Recherche fuzzy |
| date-fns | Dates |

## Installation

### Prérequis

- Node.js installé
- npm installé
- Un projet Firebase si vous voulez utiliser le mode cloud
- Une clé Anthropic si vous voulez activer les fonctions IA réelles

### Installer les dépendances

```bash
npm install
```

Sous Windows PowerShell, si `npm` est bloqué par la politique d'exécution, utilisez :

```bash
npm.cmd install
```

## Configuration

Créer un fichier `.env` à partir de l'exemple :

```bash
cp .env.example .env
```

Sous Windows :

```bash
copy .env.example .env
```

Variables disponibles :

```env
REACT_APP_ANTHROPIC_API_KEY=your_anthropic_api_key_here

REACT_APP_FIREBASE_API_KEY=your_firebase_api_key
REACT_APP_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
REACT_APP_FIREBASE_DATABASE_URL=https://your_project-default-rtdb.firebaseio.com
REACT_APP_FIREBASE_PROJECT_ID=your_project_id
REACT_APP_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
REACT_APP_FIREBASE_APP_ID=your_app_id

REACT_APP_JSON_SERVER_URL=http://localhost:3001
REACT_APP_NAME=FactureAI
REACT_APP_VERSION=1.0.0
```

Si Firebase n'est pas configuré, l'application passe automatiquement en mode local.

## Lancement

Lancer React et JSON Server en même temps :

```bash
npm run dev
```

Ou séparément :

```bash
npm start
npm run json-server
```

URLs locales :

- Application React: `http://localhost:3000`
- JSON Server: `http://localhost:3001`

## Comptes de démonstration

En mode local, deux comptes sont disponibles :

| Rôle | Email | Mot de passe |
| --- | --- | --- |
| Admin | `admin@demo.ma` | `demo1234` |
| Comptable | `user@demo.ma` | `demo1234` |

L'admin peut accéder aux articles, catégories, paramètres, validation et rejet des factures. Le comptable accède aux factures, clients, dashboard et assistant IA.

## Scripts npm

| Script | Description |
| --- | --- |
| `npm start` | Lance le frontend React |
| `npm run json-server` | Lance JSON Server sur le port 3001 |
| `npm run dev` | Lance React et JSON Server ensemble |
| `npm run build` | Génère le build de production |

## Structure du projet

```text
facturation-ai/
├─ public/
│  └─ index.html
├─ src/
│  ├─ components/
│  │  └─ layout/
│  │     └─ MainLayout.jsx
│  ├─ data/
│  │  └─ db.json
│  ├─ hooks/
│  │  ├─ useAuth.js
│  │  ├─ useClients.js
│  │  └─ useFactures.js
│  ├─ pages/
│  │  ├─ ArticlesPage.jsx
│  │  ├─ ChatAIPage.jsx
│  │  ├─ ClientsPage.jsx
│  │  ├─ DashboardPage.jsx
│  │  ├─ FacturesPage.jsx
│  │  ├─ LoginPage.jsx
│  │  ├─ NouvelleFacturePage.jsx
│  │  └─ ParametresPage.jsx
│  ├─ services/
│  │  ├─ claudeService.js
│  │  ├─ exportService.js
│  │  ├─ firebase.js
│  │  ├─ jsonService.js
│  │  ├─ pdfService.js
│  │  └─ qrService.js
│  ├─ App.js
│  └─ index.js
├─ .env.example
├─ package.json
└─ README.md
```

## Données

### JSON Server

Le fichier [src/data/db.json](src/data/db.json) contient les données locales :

- `articles`
- `categories`
- `clients`
- `factures`
- `parametres`

### Firebase

En mode Firebase, les collections attendues sont :

- `users`
- `clients`
- `factures`

Un document `users/{uid}` doit contenir au minimum :

```json
{
  "email": "admin@demo.ma",
  "nom": "Admin Demo",
  "role": "admin"
}
```

## Workflow facture

Le cycle prévu est :

1. Création de facture par un utilisateur
2. Statut initial `en_attente`
3. Validation ou rejet par un admin
4. Saisie de la date de dépôt
5. Saisie de la date d'encaissement et du type de virement
6. Passage au statut `payee`
7. Génération PDF ou export Excel

Statuts supportés :

- `en_attente`
- `validee`
- `payee`
- `rejetee`

## Méthodes de calcul

L'application supporte :

- Simple HT + TVA
- Remise par ligne
- Remise globale
- TVA par catégorie

Chaque ligne de facture peut contenir :

```json
{
  "designation": "Ordinateur portable",
  "quantite": 2,
  "prix_unitaire": 8500,
  "remise": 0,
  "categorie_id": 1,
  "taux_tva": 20
}
```

## PDF et QR code

Les factures PDF générées contiennent :

- Informations entreprise
- Logo si disponible
- Informations client
- Tableau articles/services
- Totaux HT, TVA, remise et TTC
- Signature numérique
- QR code de vérification
- Pied de page entreprise

Le QR code encode les informations principales de la facture : numéro, client, total TTC et date.

## Fonctions IA

Les fonctions IA sont centralisées dans [src/services/claudeService.js](src/services/claudeService.js).

| Fonction | Description |
| --- | --- |
| `chatAssistant` | Assistant conversationnel FactureBot |
| `genererFactureDepuisTexte` | Transforme une phrase en facture structurée |
| `genererEmailRelance` | Génère un email de relance |
| `analyserDashboard` | Produit une analyse des statistiques |
| `calculerScoreClient` | Calcule et explique la fiabilité client |
| `traduireFacture` | Prépare des labels traduits pour PDF |

Sans clé Claude, plusieurs fonctions utilisent un fallback local simple pour garder la démonstration utilisable.

## Sécurité

Le projet inclut :

- Authentification Firebase ou locale
- Rôles `admin` et `user`
- Routes protégées
- Validation de formulaires avec Yup
- Variables sensibles exclues de Git via `.gitignore`

Important : une clé Claude exposée dans une application React reste visible côté navigateur. Pour une version production, il faut déplacer les appels IA dans un backend ou une Firebase Function.

## Build

Créer une version de production :

```bash
npm run build
```

Le dossier généré est :

```text
build/
```

## État par rapport au cahier des charges

Implémenté :

- Gestion clients
- Gestion articles
- Gestion catégories
- Factures dynamiques
- Calculs automatiques
- PDF avec signature et QR code
- Workflow validation/rejet/paiement
- Dashboard analytique
- Export Excel
- Multi-devise côté paramètres et affichage
- Multi-société côté paramètres et PDF
- Assistant IA

Limites restantes :

- L'envoi email serveur réel nécessite EmailJS, Firebase Functions ou un backend.
- Le JWT personnalisé n'est pas implémenté ; Firebase Auth utilise ses propres tokens.
- Firebase Realtime Database du cahier est remplacé ici par Firestore/fallback JSON Server.
- Les taux de change sont stockés mais pas encore utilisés pour convertir automatiquement les montants historiques.

## Licence

Projet académique PFA. À adapter selon les règles de votre établissement ou de votre organisation.
