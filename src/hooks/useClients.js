// ============================================
// src/hooks/useClients.js
// Hook pour la gestion des clients
// ============================================
import { useState, useEffect } from 'react';
import { subscribeToCollection, create, update, remove } from '../services/firebase';
import { calculerScoreClient } from '../services/claudeService';

export const useClients = () => {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribeToCollection('clients', (data) => {
      setClients(data);
      setLoading(false);
    }, 'nom');
    return unsubscribe;
  }, []);

  const ajouterClient = async (data) => {
    return await create('clients', data);
  };

  const modifierClient = async (id, data) => {
    await update('clients', id, data);
  };

  const supprimerClient = async (id) => {
    await remove('clients', id);
  };

  /**
   * Recherche clients avec Fuse.js (fuzzy search)
   */
  const rechercherClients = (query, Fuse) => {
    if (!query) return clients;
    const fuse = new Fuse(clients, {
      keys: ['nom', 'email', 'tel'],
      threshold: 0.3,
    });
    return fuse.search(query).map((r) => r.item);
  };

  /**
   * Calcule le score IA d'un client
   */
  const getScoreClient = async (client, factures) => {
    const facturesClient = factures.filter((f) => f.client_id === client.id);
    return await calculerScoreClient(client, facturesClient);
  };

  return {
    clients,
    loading,
    ajouterClient,
    modifierClient,
    supprimerClient,
    rechercherClients,
    getScoreClient,
  };
};

export default useClients;
