// ============================================
// src/hooks/useFactures.js
// Hook pour toutes les opérations sur les factures
// ============================================
import { useState, useEffect, useCallback } from 'react';
import { subscribeToCollection, create, update, remove } from '../services/firebase';
import { parametresService } from '../services/jsonService';

export const useFactures = () => {
  const [factures, setFactures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Écoute en temps réel les factures
  useEffect(() => {
    const unsubscribe = subscribeToCollection('factures', (data) => {
      setFactures(data);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  /**
   * Génère le numéro suivant : FAC-2024-0001
   */
  const genererNumero = useCallback(async () => {
    const params = await parametresService.get();
    const prefixe = params?.facture?.prefixe || 'FAC';
    const annee = new Date().getFullYear();
    const num = (factures.length + 1).toString().padStart(4, '0');
    return `${prefixe}-${annee}-${num}`;
  }, [factures.length]);

  /**
   * Calcule les montants d'une facture
   * @param {Array} lignes - Lignes de facture
   * @param {number} remiseGlobale - Remise globale en %
   * @param {number} tauxTVA - Taux TVA en %
   */
  const calculerMontants = (lignes, remiseGlobale = 0, tauxTVA = 20, options = {}) => {
    const totalHT = lignes.reduce((acc, l) => {
      const sousTotal = (l.quantite || 1) * (l.prix_unitaire || 0);
      const remiseLigne = l.remise || 0;
      return acc + sousTotal - (sousTotal * remiseLigne) / 100;
    }, 0);

    const montantRemise = (totalHT * remiseGlobale) / 100;
    const baseImposable = totalHT - montantRemise;
    const montantTVA = options.methode === 'par_categorie'
      ? lignes.reduce((acc, l) => {
          const sousTotal = (l.quantite || 1) * (l.prix_unitaire || 0);
          const remiseLigne = l.remise || 0;
          const totalLigne = sousTotal - (sousTotal * remiseLigne) / 100;
          const totalLigneNet = totalLigne - (totalLigne * remiseGlobale) / 100;
          const tauxLigne = Number(l.taux_tva ?? l.categorie_tva ?? tauxTVA);
          return acc + (totalLigneNet * tauxLigne) / 100;
        }, 0)
      : (baseImposable * tauxTVA) / 100;
    const totalTTC = baseImposable + montantTVA;

    return {
      total_ht: Math.round(totalHT * 100) / 100,
      montant_remise: Math.round(montantRemise * 100) / 100,
      montant_tva: Math.round(montantTVA * 100) / 100,
      total_ttc: Math.round(totalTTC * 100) / 100,
      taux_tva: tauxTVA,
      taux_tva_label: options.methode === 'par_categorie' ? 'Par catégorie' : `${tauxTVA}%`,
    };
  };

  /**
   * Crée une nouvelle facture
   */
  const creerFacture = async (data) => {
    setError(null);
    try {
      const numero = await genererNumero();
      const montants = calculerMontants(data.lignes, data.remise_globale, data.taux_tva, {
        methode: data.methode,
      });

      const factureData = {
        ...data,
        ...montants,
        numero,
        statut: 'en_attente',
        validated_by_admin: false,
        date_creation: new Date().toISOString(),
        date_depot: null,
        date_encaissement: null,
        type_virement: null,
        signature: data.signature || null,
        workflow_message: 'Facture créée et en attente de validation.',
      };

      const id = await create('factures', factureData);
      return id;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  /**
   * Met à jour une facture
   */
  const modifierFacture = async (id, data) => {
    setError(null);
    try {
      // Recalcule les montants si les lignes changent
      if (data.lignes) {
        const montants = calculerMontants(data.lignes, data.remise_globale, data.taux_tva, {
          methode: data.methode,
        });
        await update('factures', id, { ...data, ...montants });
      } else {
        await update('factures', id, data);
      }
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  /**
   * Valide une facture (admin uniquement)
   */
  const validerFacture = async (id, adminId) => {
    await update('factures', id, {
      statut: 'validee',
      validated_by_admin: true,
      validated_at: new Date().toISOString(),
      validated_by: adminId,
      workflow_message: 'Facture validée par administrateur.',
    });
  };

  /**
   * Rejette une facture avec motif
   */
  const rejeterFacture = async (id, motif) => {
    await update('factures', id, {
      statut: 'rejetee',
      motif_rejet: motif,
      rejected_at: new Date().toISOString(),
      workflow_message: `Facture rejetée: ${motif}`,
    });
  };

  /**
   * Marque une facture comme payée
   */
  const marquerPayee = async (id, { dateDepot, dateEncaissement, typeVirement }) => {
    await update('factures', id, {
      statut: 'payee',
      date_depot: dateDepot || null,
      date_encaissement: dateEncaissement,
      type_virement: typeVirement,
      workflow_message: 'Facture marquée comme payée.',
    });
  };

  /**
   * Supprime une facture
   */
  const supprimerFacture = async (id) => {
    await remove('factures', id);
  };

  /**
   * Statistiques calculées
   */
  const stats = {
    totalFactures: factures.length,
    totalEncaisse: factures
      .filter((f) => f.statut === 'payee')
      .reduce((acc, f) => acc + (f.total_ttc || 0), 0),
    enAttente: factures.filter((f) => f.statut === 'en_attente').length,
    montantEnAttente: factures
      .filter((f) => f.statut === 'en_attente')
      .reduce((acc, f) => acc + (f.total_ttc || 0), 0),
    rejetees: factures.filter((f) => f.statut === 'rejetee').length,
    payees: factures.filter((f) => f.statut === 'payee').length,
    montantMoyen: factures.length
      ? factures.reduce((acc, f) => acc + (f.total_ttc || 0), 0) / factures.length
      : 0,
  };

  return {
    factures,
    loading,
    error,
    stats,
    creerFacture,
    modifierFacture,
    validerFacture,
    rejeterFacture,
    marquerPayee,
    supprimerFacture,
    calculerMontants,
  };
};

export default useFactures;
