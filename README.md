# FactureAI — Application de gestion de facturation avec IA

> Projet PFA — Frontend React avec Intelligence Artificielle

---

## Structure du projet

```
facturation-ai/
├── src/
│   ├── data/
│   │   └── db.json                  # Articles, catégories, paramètres (JSON Server)
│   ├── services/
│   │   ├── firebase.js              # Config Firebase + CRUD helpers
│   │   ├── claudeService.js         # Toutes les fonctions IA (Claude API)
│   │   ├── jsonService.js           # API JSON Server (articles, paramètres)
│   │   └── pdfService.js            # Génération PDF (jsPDF)
│   ├── hooks/
│   │   ├── useAuth.js               # Authentification + rôles Firebase
│   │   ├── useFactures.js           # CRUD factures + calculs automatiques
│   │   └── useClients.js            # CRUD clients + recherche fuzzy
│   ├── components/
│   │   └── layout/
│   │       └── MainLayout.jsx       # Sidebar + AppBar responsive
│   ├── pages/
│   │   ├── LoginPage.jsx            # Connexion Firebase Auth
│   │   ├── DashboardPage.jsx        # KPIs + graphiques + analyse IA
│   │   ├── FacturesPage.jsx         # Liste factures + actions + email IA
│   │   ├── NouvelleFacturePage.jsx  # Créer/modifier facture + IA + signature
│   │   ├── ClientsPage.jsx          # Gestion clients + score fiabilité IA
│   │   ├── ChatAIPage.jsx           # Chatbot Claude intégré
│   │   ├── ArticlesPage.jsx         # CRUD articles (admin)
│   │   └── ParametresPage.jsx       # Paramètres entreprise (admin)
│   ├── App.js                       # Router + Thème MUI + Auth Provider
│   └── index.js                     # Point d'entrée React
├── .env.example                     # Template variables d'environnement
├── package.json
└── README.md
```

---

## Installation

### 1. Cloner et installer les dépendances

```bash
# Cloner le projet
git clone <url-repo>
cd facturation-ai

# Installer les dépendances
npm install
```

### 2. Configurer les variables d'environnement

```bash
cp .env.example .env
```

Puis remplir `.env` :

```env
REACT_APP_ANTHROPIC_API_KEY=sk-ant-...
REACT_APP_FIREBASE_API_KEY=...
REACT_APP_FIREBASE_AUTH_DOMAIN=...
REACT_APP_FIREBASE_DATABASE_URL=...
REACT_APP_FIREBASE_PROJECT_ID=...
REACT_APP_FIREBASE_STORAGE_BUCKET=...
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=...
REACT_APP_FIREBASE_APP_ID=...
```

### 3. Configurer Firebase

1. Aller sur [https://console.firebase.google.com](https://console.firebase.google.com)
2. Créer un projet
3. Activer **Authentication** > Email/Password
4. Activer **Firestore Database**
5. Créer les collections : `factures`, `clients`, `users`
6. Ajouter les comptes de démo dans Authentication :
   - `admin@demo.ma` / `demo1234` → rôle `admin` dans Firestore/users
   - `user@demo.ma` / `demo1234` → rôle `user` dans Firestore/users

### 4. Lancer l'application

```bash
# Terminal 1 : React app
npm start

# Terminal 2 : JSON Server (articles et paramètres)
npm run json-server
```

L'application sera disponible sur **http://localhost:3000**

---

## Fonctionnalités IA (Claude API)

| Fonctionnalité | Description | Fichier |
|---|---|---|
| **Chatbot assistant** | Répond aux questions sur les factures | `claudeService.chatAssistant()` |
| **Génération par texte** | "Facture pour Ahmed, 3 laptops 5000 MAD" | `claudeService.genererFactureDepuisTexte()` |
| **Email de relance** | Email personnalisé généré automatiquement | `claudeService.genererEmailRelance()` |
| **Analyse dashboard** | Insights IA sur les statistiques | `claudeService.analyserDashboard()` |
| **Score client** | Fiabilité de paiement avec explication | `claudeService.calculerScoreClient()` |
| **Saisie vocale** | Dictée de facture via Web Speech API | `NouvelleFacturePage.jsx` |

---

## Architecture des données Firebase

### Collection `factures`
```json
{
  "id": "auto",
  "numero": "FAC-2024-0001",
  "date_creation": "ISO string",
  "client_id": "ref client",
  "client_nom": "string",
  "lignes": [{ "designation", "quantite", "prix_unitaire", "remise" }],
  "total_ht": 0,
  "taux_tva": 20,
  "montant_tva": 0,
  "total_ttc": 0,
  "remise_globale": 0,
  "statut": "en_attente | validee | payee | rejetee",
  "validated_by_admin": false,
  "signature": "base64 ou null",
  "notes": "string",
  "date_depot": null,
  "date_encaissement": null,
  "type_virement": null
}
```

### Collection `clients`
```json
{
  "id": "auto",
  "nom": "string",
  "email": "string",
  "tel": "string",
  "adresse": "string"
}
```

---

## Méthodes de calcul disponibles

1. **Simple HT + TVA** : `Total HT × (1 + TVA%)`
2. **Remise par ligne** : Chaque article peut avoir une remise %
3. **Remise globale** : Remise appliquée sur le total HT avant TVA
4. **TVA par catégorie** : Informatique 20%, Services 10%, Formation 0%

---

## Rôles utilisateurs

| Rôle | Accès |
|---|---|
| **user** (comptable) | Dashboard, Factures, Clients, Chat IA |
| **admin** | Tout + Articles, Paramètres, Valider/Rejeter factures |

---

## Améliorations possibles (Phase 2 & 3)

- [ ] OCR factures scannées (Tesseract.js)
- [ ] Export Excel (SheetJS)
- [ ] Prédiction retards paiement (TensorFlow.js)
- [ ] Détection anomalies (ML.js)
- [ ] Envoi email réel (EmailJS / Firebase Functions)
- [ ] Multi-devise
- [ ] Multi-société
- [ ] QR Code sur PDF
- [ ] Archivage annuel automatique

---

## Technologies utilisées

| Technologie | Rôle |
|---|---|
| React 18 | Interface utilisateur |
| Material UI v5 | Composants UI |
| Firebase v10 | Auth + Firestore |
| JSON Server | Mock API articles |
| Claude API (Anthropic) | Intelligence artificielle |
| jsPDF + autotable | Génération PDF |
| Recharts | Graphiques dashboard |
| Formik + Yup | Formulaires + validation |
| React Router v6 | Navigation |
| date-fns | Manipulation dates |
| Fuse.js | Recherche fuzzy |
| Web Speech API | Saisie vocale |

---

*Développé dans le cadre du PFA — Gestion de facturation intelligente*
