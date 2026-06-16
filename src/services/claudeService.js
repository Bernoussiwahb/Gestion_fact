// ============================================
// src/services/claudeService.js
// Toutes les fonctionnalités IA avec Claude API
// ============================================

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const API_KEY = process.env.REACT_APP_ANTHROPIC_API_KEY;
const MODEL = 'claude-opus-4-6';

/**
 * Appel de base à l'API Claude
 * @param {string} systemPrompt - Rôle et contexte pour l'IA
 * @param {string} userMessage - Message de l'utilisateur
 * @param {number} maxTokens
 * @returns {Promise<string>} - Réponse textuelle de Claude
 */
const parseClaudeResponse = async (response) => {
  const data = await response.json().catch(() => null);
  if (!data) throw new Error('Réponse vide de Claude.');

  if (data.error) {
    const message = typeof data.error === 'string'
      ? data.error
      : data.error.message || JSON.stringify(data.error);
    throw new Error(`Erreur Claude: ${message}`);
  }

  if (typeof data.completion === 'string') return data.completion;
  if (Array.isArray(data?.content) && data.content[0]?.text) return data.content[0].text;
  if (Array.isArray(data?.output?.[0]?.content) && data.output[0].content[0]?.text) return data.output[0].content[0].text;
  if (Array.isArray(data?.choices) && data.choices[0]?.message?.content) return data.choices[0].message.content;
  if (typeof data?.text === 'string') return data.text;
  if (typeof data === 'string') return data;

  throw new Error(`Impossible de parser la réponse Claude: ${JSON.stringify(data)}`);
};

const callClaude = async (systemPrompt, userMessageOrMessages, maxTokens = 1000) => {
  if (!API_KEY) {
    throw new Error('Clé API Claude manquante. Configure REACT_APP_ANTHROPIC_API_KEY dans .env');
  }

  const messages = Array.isArray(userMessageOrMessages)
    ? [{ role: 'system', content: systemPrompt }, ...userMessageOrMessages]
    : [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessageOrMessages },
      ];

  const response = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens_to_sample: maxTokens,
      messages,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`Erreur API Claude: ${response.status} ${response.statusText} ${errorText}`.trim());
  }

  return await parseClaudeResponse(response);
};

// ============================================
// 1. CHATBOT ASSISTANT FACTURES
// ============================================

/**
 * Chatbot conversationnel pour l'app de facturation
 * @param {Array} messages - Historique de conversation [{role, content}]
 * @param {Object} context - Données contextuelles (factures, clients, stats)
 * @returns {Promise<string>}
 */
export const chatAssistant = async (messages, context = {}) => {
  const systemPrompt = `Tu es FactureBot, un assistant intelligent intégré dans une application de gestion de facturation marocaine.

Tu aides les utilisateurs (comptables, agents) à :
- Comprendre leurs factures et statistiques
- Créer et gérer des factures
- Suivre les paiements et relances
- Analyser les données financières

Contexte actuel de l'application :
- Nombre de factures : ${context.totalFactures || 0}
- Montant total encaissé : ${context.totalEncaisse || 0} MAD
- Factures en attente : ${context.facturesEnAttente || 0}
- Clients actifs : ${context.totalClients || 0}

Réponds toujours en français, de façon concise et professionnelle.
Si on te demande des données spécifiques que tu n'as pas, dis-le clairement.`;

  // Fallback local assistant when no API key is configured
  const localChatAssistant = (msgs, ctx) => {
    const last = Array.isArray(msgs) && msgs.length ? msgs[msgs.length - 1].content : '';
    const textLower = String(last || '').toLowerCase();

    // Helper: trouver un client par id, numéro, nom, téléphone, email, société ou adresse
    const findClient = (query) => {
      if (!Array.isArray(ctx.clients)) return null;
      const q = String(query || '').trim().toLowerCase();
      if (!q) return null;

      // id or numero exact match
      let c = ctx.clients.find((c) => String(c.id) === q || String(c.numero) === q);
      if (c) return c;

      // phone contains
      c = ctx.clients.find((c) => c.tel && String(c.tel).toLowerCase().includes(q));
      if (c) return c;

      // email contains or exact
      c = ctx.clients.find((c) => c.email && String(c.email).toLowerCase().includes(q));
      if (c) return c;

      // société / entreprise
      c = ctx.clients.find((c) => {
        const soc = String(c.societe || c.entreprise || c.raison_sociale || '').toLowerCase();
        return soc && soc.includes(q);
      });
      if (c) return c;

      // adresse / ville contains
      c = ctx.clients.find((c) => {
        const addr = String(c.adresse || c.ville || c.address || '').toLowerCase();
        return addr && addr.includes(q);
      });
      if (c) return c;

      // match all words in name
      const words = q.split(/\s+/).filter(Boolean);
      c = ctx.clients.find((c) => {
        const name = String(c.nom || c.name || '').toLowerCase();
        return words.length > 0 && words.every((w) => name.includes(w));
      });
      if (c) return c;

      // partial name match
      c = ctx.clients.find((c) => {
        const name = String(c.nom || c.name || '').toLowerCase();
        return words.some((w) => name.includes(w));
      });

      return c || null;
    };

    // Si la requête cherche un client spécifique (nom, id, téléphone)
    const clientMentionMatch = last.match(/client\s*(?:n°|no|numero|#)?\s*[:\-\s]*([0-9]+)|client\s*[:\-\s]*([A-Za-zÀ-ÖØ-öø-ÿ0-9 \-']{2,})/i);
    if (clientMentionMatch) {
      const idPart = clientMentionMatch[1];
      const namePart = clientMentionMatch[2];
      const key = idPart || namePart;
      const found = findClient(key);
      if (found) {
        const nom = found.nom || found.name || '';
        const societe = found.societe || found.entreprise || found.raison_sociale || '';
        const addr = [found.adresse, found.ville, found.code_postal].filter(Boolean).join(', ') || 'Adresse non disponible';
        const tel = found.tel || found.telephone || 'Téléphone non disponible';
        const email = found.email || found.mail || 'Email non disponible';
        const extra = found.siret || found.ice || found.vat || '';
        return `Client: ${nom || found.id}\nSociété: ${societe || 'Non renseignée'}\nTél: ${tel}\nEmail: ${email}\nAdresse: ${addr}${extra ? '\nIdentifiant fiscal: ' + extra : ''}`;
      }
    }

    // Questions sur les factures
    if (/factures? en attente|en attente/.test(textLower)) {
      const n = ctx.facturesEnAttente ?? ctx.enAttente ?? 0;
      const montant = ctx.montantEnAttente ?? 0;
      return `Il y a ${n} facture(s) en attente pour un montant total d'environ ${montant} MAD.`;
    }

    if (/montant total encaissé|total encaissé|encaissé/.test(textLower)) {
      const encaisse = ctx.totalEncaisse ?? 0;
      return `Le montant total encaissé est d'environ ${encaisse} MAD.`;
    }

    if (/clients? les plus actifs|clients les plus actifs/.test(textLower)) {
      if (Array.isArray(ctx.clients) && ctx.clients.length > 0) {
        const names = ctx.clients.slice(0, 3).map((c) => c.nom || c.name).filter(Boolean);
        return `Clients les plus actifs : ${names.join(', ')}.`;
      }
      return `Il y a ${ctx.totalClients ?? ctx.clients?.length ?? 0} client(s) actif(s). Je n'ai pas plus de détails ici.`;
    }

    // Si l'utilisateur demande le numéro/téléphone d'un client sans mot 'client' explicite
    if (/tél|tel|num(éro|ero)|phone|contact/i.test(textLower)) {
      // tente d'extraire un nom propre après 'pour' ou 'de'
      const nameMatch = last.match(/(?:pour|de|client)\s+([A-Za-zÀ-ÖØ-öø-ÿ \-']{2,})/i);
      const key = nameMatch ? nameMatch[1] : last;
      const found = findClient(key);
      if (found) {
        const tel = found.tel || 'Téléphone non disponible';
        return `Le numéro de ${found.nom || found.name || found.id} est ${tel}.`; 
      }
      return `Je n'ai pas trouvé ce client localement. Vérifie l'orthographe ou ajoute le client au système.`;
    }

    if (/comment.*créer|créer.*facture|nouvelle facture/.test(textLower)) {
      return `Pour créer une nouvelle facture : ouvre la page "Nouvelle Facture", remplis le client, ajoute les lignes (désignation, quantité, prix), puis clique sur Enregistrer. Tu peux aussi utiliser la génération par texte libre via le bouton "Générer".`;
    }

    if (/valider.*facture|comment.*valider/.test(textLower)) {
      return `Pour valider une facture : vérifie les montants et les informations client, puis change le statut en 'payée' ou utilise le bouton de validation selon l'interface. Assure-toi que la facture a un numéro et une date.`;
    }

    // Fallback generic answer
    return `Assistant IA hors-ligne : je peux répondre aux questions simples sur les factures (ex: nombre en attente, total encaissé, comment créer une facture). Essaie une question courte ou utilise la génération par texte libre.`;
  };

  if (!API_KEY) {
    // Build richer context for local assistant when possible
    const richCtx = {
      totalFactures: (context.totalFactures ?? context.total) || 0,
      totalEncaisse: context.totalEncaisse ?? 0,
      facturesEnAttente: context.facturesEnAttente ?? context.enAttente ?? 0,
      totalClients: context.totalClients ?? (context.clients?.length ?? 0),
      clients: context.clients ?? [],
      montantEnAttente: context.montantEnAttente ?? 0,
      rejetees: context.rejetees ?? 0,
    };
    return localChatAssistant(messages, richCtx);
  }

  return await callClaude(systemPrompt, messages, 800);
};

// ============================================
// 2. GÉNÉRATION DE FACTURE PAR TEXTE LIBRE
// ============================================

/**
 * Génère les données d'une facture à partir d'un texte naturel
 * Ex: "Facture pour Ahmed Benali, 3 laptops à 5000 DH et 2 jours de conseil"
 * @param {string} texte - Description en langage naturel
 * @param {Array} articlesDisponibles - Liste des articles existants
 * @returns {Promise<Object>} - Données structurées de la facture
 */
// Analyse locale du texte sans API (mode démo)
const parserTexteLocal = (texte, articlesDisponibles = [], clientsDisponibles = []) => {
  const lignes = [];
  const texteNorm = texte.toLowerCase();

  // Extraction du nom client : "pour X," ou "de X," avec matching contre les clients disponibles
  let client_id = '';
  let client_nom = '';
  
  const clientMatch = texte.match(/(?:pour|client\s*:?)\s+([A-ZÀ-Ü][a-zà-ü\s\-']+)/i);
  if (clientMatch) {
    const nomExtrait = clientMatch[1].trim();
    // Chercher le client dans la liste disponible
    const clientTrouve = clientsDisponibles.find(c => 
      c.nom.toLowerCase().includes(nomExtrait.toLowerCase()) ||
      nomExtrait.toLowerCase().includes(c.nom.toLowerCase())
    );
    if (clientTrouve) {
      client_id = clientTrouve.id;
      client_nom = clientTrouve.nom;
    } else {
      client_nom = nomExtrait;
    }
  }

  // Extraction des lignes : "N article(s) à P MAD" ou "N article(s) P MAD"
  const regexLigne = /(\d+(?:[.,]\d+)?)\s+([\wÀ-ž][\wÀ-ž\s\-]{1,39}?)\s+(?:à|au prix de)?\s*(\d+(?:[.,]\d+)?)\s*(?:MAD|DH|dh|mad)/gi;
  let match;
  while ((match = regexLigne.exec(texte)) !== null) {
    const qte = parseFloat(match[1].replace(',', '.'));
    const designation = match[2].trim();
    const prix = parseFloat(match[3].replace(',', '.'));
    if (qte > 0 && prix > 0 && designation.length > 2) {
      // Cherche un article correspondant dans la liste
      const articleExistant = articlesDisponibles.find((a) =>
        a.designation.toLowerCase().includes(designation.toLowerCase().split(' ')[0])
      );
      lignes.push({
        designation: articleExistant ? articleExistant.designation : designation,
        quantite: qte,
        prix_unitaire: prix,
        article_id: articleExistant ? articleExistant.id : null,
      });
    }
  }

  // Extraction de la remise
  let notes = '';
  const remiseMatch = texte.match(/remise\s+(?:de\s+)?(\d+)\s*%/i);
  if (remiseMatch) notes = `Remise de ${remiseMatch[1]}%`;

  return { client_id, client_nom, lignes, notes };
};

export const genererFactureDepuisTexte = async (texte, articlesDisponibles = [], clientsDisponibles = []) => {
  // Mode démo si pas de clé API
  if (!API_KEY) {
    return parserTexteLocal(texte, articlesDisponibles, clientsDisponibles);
  }

  const systemPrompt = `Tu es un assistant de facturation.
À partir d'une description en langage naturel, tu extrais les informations structurées d'une facture.

Articles disponibles dans le système :
${articlesDisponibles.map((a) => `- ${a.designation} (${a.prix_unitaire} MAD, cat: ${a.categorie_id})`).join('\n')}

Clients disponibles :
${clientsDisponibles.map((c) => `- ${c.nom} (ID: ${c.id}, Email: ${c.email})`).join('\n')}

Réponds UNIQUEMENT avec un JSON valide, sans markdown, sans texte avant ou après.
Format exact :
{
  "client_id": "id du client si trouvé ou vide",
  "client_nom": "nom du client si mentionné",
  "lignes": [
    {
      "designation": "nom de l'article",
      "quantite": 1,
      "prix_unitaire": 0,
      "article_id": null
    }
  ],
  "notes": "remarques éventuelles"
}`;

  const result = await callClaude(systemPrompt, texte, 600);

  try {
    return JSON.parse(result.trim());
  } catch {
    return { client_nom: '', lignes: [], notes: result };
  }
};

// ============================================
// 3. EMAIL DE RELANCE AUTOMATIQUE
// ============================================

/**
 * Génère un email de relance personnalisé pour une facture impayée
 * @param {Object} facture - Données de la facture
 * @param {Object} client - Données du client
 * @param {number} joursRetard - Nombre de jours de retard
 * @returns {Promise<Object>} - {sujet, corps}
 */
export const genererEmailRelance = async (facture, client, joursRetard) => {
  if (!API_KEY) {
    return {
      sujet: `Relance - Facture ${facture.numero}`,
      corps: `Bonjour ${client.nom},\n\nNous vous relançons au sujet de la facture ${facture.numero} d'un montant de ${facture.total_ttc} MAD, émise le ${facture.date_creation}. Merci de régler dès que possible ou de nous contacter si vous avez des questions.\n\nCordialement,\nMonEntreprise SARL`,
    };
  }

  const systemPrompt = `Tu es un assistant pour rédiger des emails professionnels de relance de paiement.
Rédige un email courtois mais ferme, en français.
Réponds UNIQUEMENT avec un JSON : {"sujet": "...", "corps": "..."}`;

  const prompt = `Génère un email de relance pour :
- Client : ${client.nom} (${client.email})
- Facture N° : ${facture.numero}
- Montant TTC : ${facture.total_ttc} MAD
- Date d'émission : ${facture.date_creation}
- Retard : ${joursRetard} jours
- Notre entreprise : MonEntreprise SARL

L'email doit être professionnel, rappeler le montant dû, et proposer de contacter pour tout renseignement.`;

  const result = await callClaude(systemPrompt, prompt, 500);

  try {
    return JSON.parse(result.trim());
  } catch {
    return {
      sujet: `Relance - Facture ${facture.numero}`,
      corps: result,
    };
  }
};

// ============================================
// 4. ANALYSE DU TABLEAU DE BORD
// ============================================

/**
 * Génère une analyse IA des statistiques du tableau de bord
 * @param {Object} stats - Statistiques de l'application
 * @returns {Promise<string>} - Analyse en français
 */
export const analyserDashboard = async (stats) => {
  if (!API_KEY) {
    return `Analyse IA indisponible : aucune clé Claude configurée. Statistiques : ${stats.totalFactures} factures, ${stats.totalEncaisse} MAD encaissés, ${stats.enAttente} en attente, ${stats.rejetees} rejetées.`;
  }

  const systemPrompt = `Tu es un analyste financier expert en PME marocaines.
Analyse les données de facturation et fournis des insights utiles en 3-4 phrases maximum.
Sois concis, factuel, et suggère une action concrète.`;

  const prompt = `Voici les statistiques du mois :
- Total factures : ${stats.totalFactures}
- Montant total encaissé : ${stats.totalEncaisse} MAD
- Factures en attente : ${stats.enAttente} (${stats.montantEnAttente} MAD)
- Factures rejetées : ${stats.rejetees}
- Nouveau clients ce mois : ${stats.nouveauxClients}
- Mois précédent encaissé : ${stats.moisPrecedentEncaisse} MAD

Donne une analyse courte et un conseil actionnable.`;

  return await callClaude(systemPrompt, prompt, 300);
};

// ============================================
// 5. SCORE DE FIABILITÉ CLIENT
// ============================================

/**
 * Calcule et explique le score de fiabilité d'un client
 * @param {Object} client - Données du client
 * @param {Array} facturesClient - Historique des factures du client
 * @returns {Promise<Object>} - {score: 0-100, niveau: string, explication: string}
 */
export const calculerScoreClient = async (client, facturesClient) => {
  // Calcul local du score (sans IA)
  const total = facturesClient.length;
  if (total === 0) return { score: 50, niveau: 'Nouveau', explication: 'Aucun historique disponible.' };

  const payees = facturesClient.filter((f) => f.statut === 'payee').length;
  const rejetees = facturesClient.filter((f) => f.statut === 'rejetee').length;
  const enAttente = facturesClient.filter((f) => f.statut === 'en_attente').length;

  // Score de base
  let score = Math.round((payees / total) * 100);
  score -= rejetees * 10;
  score = Math.max(0, Math.min(100, score));

  // Niveau
  let niveau = 'Excellent';
  if (score < 40) niveau = 'Risqué';
  else if (score < 60) niveau = 'Moyen';
  else if (score < 80) niveau = 'Bon';

  // Explication IA
  const systemPrompt = `Tu es un analyste crédit. En 2 phrases maximum, explique le score de fiabilité d'un client.`;
  const prompt = `Client ${client.nom} : score ${score}/100, ${payees} factures payées, ${rejetees} rejetées, ${enAttente} en attente sur ${total} total.`;

  try {
    const explication = await callClaude(systemPrompt, prompt, 150);
    return { score, niveau, explication };
  } catch {
    return { score, niveau, explication: `${payees} factures payées sur ${total}.` };
  }
};

// ============================================
// 6. TRADUCTION PDF MULTILINGUE
// ============================================

/**
 * Traduit les données d'une facture pour le PDF
 * @param {Object} facture - Données de la facture
 * @param {string} langue - 'fr' | 'ar' | 'en'
 * @returns {Promise<Object>} - Données traduites
 */
export const traduireFacture = async (facture, langue) => {
  if (langue === 'fr') return facture; // Pas besoin de traduire

  const systemPrompt = `Tu es un traducteur professionnel spécialisé en documents commerciaux/facturation.
Traduis les textes en conservant les nombres et montants tels quels.
Réponds UNIQUEMENT avec un JSON valide.`;

  const champsATraduire = {
    labels: {
      facture: 'Facture',
      date: 'Date',
      client: 'Client',
      designation: 'Désignation',
      quantite: 'Quantité',
      prix_unitaire: 'Prix unitaire',
      total_ht: 'Total HT',
      tva: 'TVA',
      total_ttc: 'Total TTC',
      statut: 'Statut',
      signature: 'Signature',
    },
  };

  const prompt = `Traduis ces labels de facture en ${langue === 'ar' ? 'arabe' : 'anglais'} :
${JSON.stringify(champsATraduire.labels)}
Réponds avec un JSON {"labels": {...}}`;

  try {
    const result = await callClaude(systemPrompt, prompt, 400);
    const { labels } = JSON.parse(result.trim());
    return { ...facture, labels };
  } catch {
    return facture;
  }
};

export default {
  chatAssistant,
  genererFactureDepuisTexte,
  genererEmailRelance,
  analyserDashboard,
  calculerScoreClient,
  traduireFacture,
};
