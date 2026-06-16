// ============================================
// src/pages/ParametresPage.jsx
// Parametres de l'application (Admin)
// ============================================
import React, { useEffect, useState } from 'react';
import {
  Box, Card, CardContent, Typography, TextField, Button,
  Grid, Divider, Alert, Select, MenuItem, FormControl, InputLabel,
  IconButton
} from '@mui/material';
import { Add, Delete, Save } from '@mui/icons-material';
import { parametresService } from '../services/jsonService';

const DEVISES = ['MAD', 'EUR', 'USD'];

const normaliserParams = (data = {}) => {
  const entreprise = data.entreprise || {};
  const societes = data.societes?.length
    ? data.societes
    : [{ id: 'societe-principale', ...entreprise, nom: entreprise.nom || 'MonEntreprise SARL' }];

  return {
    ...data,
    entreprise,
    societe_active_id: data.societe_active_id || societes[0]?.id,
    societes,
    facture: {
      prefixe: 'FAC',
      tva_defaut: 20,
      devise: 'MAD',
      conditions_paiement: 30,
      mentions_legales: '',
      taux_change: { MAD: 1, EUR: 11, USD: 10 },
      ...(data.facture || {}),
    },
  };
};

const ParametresPage = () => {
  const [params, setParams] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    parametresService.get().then((data) => setParams(normaliserParams(data)));
  }, []);

  const handleChange = (section, field, value) => {
    setParams((prev) => ({
      ...prev,
      [section]: { ...prev[section], [field]: value },
    }));
  };

  const handleTauxChange = (devise, value) => {
    setParams((prev) => ({
      ...prev,
      facture: {
        ...prev.facture,
        taux_change: {
          ...(prev.facture?.taux_change || {}),
          [devise]: Number(value),
        },
      },
    }));
  };

  const handleSocieteChange = (id, field, value) => {
    setParams((prev) => ({
      ...prev,
      societes: prev.societes.map((societe) =>
        societe.id === id ? { ...societe, [field]: value } : societe
      ),
    }));
  };

  const ajouterSociete = () => {
    const id = `societe-${Date.now()}`;
    setParams((prev) => ({
      ...prev,
      societes: [
        ...prev.societes,
        {
          id,
          nom: 'Nouvelle société',
          adresse: '',
          tel: '',
          email: '',
          ice: '',
          logo: '',
        },
      ],
      societe_active_id: id,
    }));
  };

  const supprimerSociete = (id) => {
    setParams((prev) => {
      const societes = prev.societes.filter((societe) => societe.id !== id);
      const activeId = prev.societe_active_id === id ? societes[0]?.id : prev.societe_active_id;
      return { ...prev, societes, societe_active_id: activeId };
    });
  };

  const sauvegarder = async () => {
    const activeSociete =
      params.societes.find((societe) => societe.id === params.societe_active_id) ||
      params.societes[0] ||
      params.entreprise;
    await parametresService.update({ ...params, entreprise: activeSociete });
    setParams((prev) => ({ ...prev, entreprise: activeSociete }));
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  if (!params) return null;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>Paramètres</Typography>
        <Button variant="contained" startIcon={<Save />} onClick={sauvegarder}>
          Sauvegarder
        </Button>
      </Box>

      {saved && <Alert severity="success" sx={{ mb: 2 }}>Paramètres sauvegardés avec succès.</Alert>}

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Facturation</Typography>
              <Divider sx={{ mb: 2 }} />
              <TextField
                fullWidth
                label="Préfixe numéro"
                value={params.facture?.prefixe || ''}
                onChange={(e) => handleChange('facture', 'prefixe', e.target.value)}
                sx={{ mb: 2 }}
              />
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>Devise principale</InputLabel>
                <Select
                  value={params.facture?.devise || 'MAD'}
                  label="Devise principale"
                  onChange={(e) => handleChange('facture', 'devise', e.target.value)}
                >
                  {DEVISES.map((devise) => (
                    <MenuItem key={devise} value={devise}>{devise}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                fullWidth
                type="number"
                label="TVA par défaut (%)"
                value={params.facture?.tva_defaut || 20}
                onChange={(e) => handleChange('facture', 'tva_defaut', Number(e.target.value))}
                sx={{ mb: 2 }}
              />
              <TextField
                fullWidth
                type="number"
                label="Délai paiement (jours)"
                value={params.facture?.conditions_paiement || ''}
                onChange={(e) => handleChange('facture', 'conditions_paiement', Number(e.target.value))}
                sx={{ mb: 2 }}
              />
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Mentions légales"
                value={params.facture?.mentions_legales || ''}
                onChange={(e) => handleChange('facture', 'mentions_legales', e.target.value)}
              />
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Multi-devise</Typography>
              <Divider sx={{ mb: 2 }} />
              {DEVISES.map((devise) => (
                <TextField
                  key={devise}
                  fullWidth
                  type="number"
                  label={`Taux ${devise} vers MAD`}
                  value={params.facture?.taux_change?.[devise] ?? (devise === 'MAD' ? 1 : '')}
                  onChange={(e) => handleTauxChange(devise, e.target.value)}
                  sx={{ mb: 2 }}
                />
              ))}
              <Alert severity="info">
                La devise sélectionnée est appliquée aux factures et aux exports. Les taux sont prêts pour de futures conversions.
              </Alert>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">Multi-société</Typography>
                <Button variant="outlined" startIcon={<Add />} onClick={ajouterSociete}>
                  Ajouter société
                </Button>
              </Box>
              <FormControl fullWidth sx={{ mb: 3 }}>
                <InputLabel>Société active</InputLabel>
                <Select
                  value={params.societe_active_id || ''}
                  label="Société active"
                  onChange={(e) => setParams((prev) => ({ ...prev, societe_active_id: e.target.value }))}
                >
                  {params.societes.map((societe) => (
                    <MenuItem key={societe.id} value={societe.id}>{societe.nom}</MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Grid container spacing={2}>
                {params.societes.map((societe) => (
                  <Grid item xs={12} md={6} key={societe.id}>
                    <Card variant="outlined">
                      <CardContent>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                          <Typography variant="subtitle2" fontWeight={700}>{societe.nom}</Typography>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={params.societes.length === 1}
                            onClick={() => supprimerSociete(societe.id)}
                          >
                            <Delete fontSize="small" />
                          </IconButton>
                        </Box>
                        {[
                          { key: 'nom', label: 'Raison sociale' },
                          { key: 'adresse', label: 'Adresse' },
                          { key: 'tel', label: 'Téléphone' },
                          { key: 'email', label: 'Email' },
                          { key: 'ice', label: 'ICE' },
                          { key: 'logo', label: 'Logo base64 / URL' },
                        ].map(({ key, label }) => (
                          <TextField
                            key={key}
                            fullWidth
                            size="small"
                            label={label}
                            value={societe[key] || ''}
                            onChange={(e) => handleSocieteChange(societe.id, key, e.target.value)}
                            sx={{ mb: 1.5 }}
                          />
                        ))}
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ParametresPage;
