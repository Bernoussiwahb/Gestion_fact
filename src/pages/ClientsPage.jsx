// ============================================
// src/pages/ClientsPage.jsx
// Gestion clients avec score de fiabilité IA
// ============================================
import React, { useState } from 'react';
import {
  Box, Card, CardContent, Typography, Button, TextField, Grid,
  Dialog, DialogTitle, DialogContent, DialogActions, IconButton,
  Chip, Avatar, LinearProgress, Tooltip, Divider
} from '@mui/material';
import { Add, Edit, Delete, AutoAwesome, Person } from '@mui/icons-material';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useClients } from '../hooks/useClients';
import { useFactures } from '../hooks/useFactures';
import { calculerScoreClient } from '../services/claudeService';

const ClientsPage = () => {
  const { clients, loading, ajouterClient, modifierClient, supprimerClient } = useClients();
  const { factures } = useFactures();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [clientEdit, setClientEdit] = useState(null);
  const [scores, setScores] = useState({});
  const [scoreLoading, setScoreLoading] = useState(null);
  const [search, setSearch] = useState('');

  const formik = useFormik({
    initialValues: { nom: '', email: '', tel: '', adresse: '' },
    validationSchema: Yup.object({
      nom: Yup.string().required('Nom requis'),
      email: Yup.string().email('Email invalide').required('Email requis'),
    }),
    onSubmit: async (values, { resetForm }) => {
      if (clientEdit) {
        await modifierClient(clientEdit.id, values);
      } else {
        await ajouterClient(values);
      }
      resetForm();
      setDialogOpen(false);
      setClientEdit(null);
    },
  });

  const ouvrirDialog = (client = null) => {
    setClientEdit(client);
    if (client) {
      formik.setValues({ nom: client.nom, email: client.email, tel: client.tel || '', adresse: client.adresse || '' });
    } else {
      formik.resetForm();
    }
    setDialogOpen(true);
  };

  const analyserScore = async (client) => {
    setScoreLoading(client.id);
    const facturesClient = factures.filter((f) => f.client_id === client.id);
    try {
      const score = await calculerScoreClient(client, facturesClient);
      setScores((prev) => ({ ...prev, [client.id]: score }));
    } catch {
      setScores((prev) => ({ ...prev, [client.id]: { score: 50, niveau: 'Inconnu', explication: 'Erreur API.' } }));
    } finally {
      setScoreLoading(null);
    }
  };

  const scoreColor = (score) => {
    if (score >= 80) return 'success';
    if (score >= 60) return 'warning';
    return 'error';
  };

  const clientsFiltres = clients.filter((c) =>
    !search || c.nom?.toLowerCase().includes(search.toLowerCase()) || c.email?.toLowerCase().includes(search.toLowerCase())
  );

  const facturesParClient = (clientId) => factures.filter((f) => f.client_id === clientId);
  const caParClient = (clientId) =>
    facturesParClient(clientId)
      .filter((f) => f.statut === 'payee')
      .reduce((a, f) => a + (f.total_ttc || 0), 0);

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>Clients</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => ouvrirDialog()}>
          Nouveau client
        </Button>
      </Box>

      <TextField
        size="small" placeholder="Rechercher un client..."
        value={search} onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 2, maxWidth: 320 }}
      />

      <Grid container spacing={2}>
        {clientsFiltres.map((client) => {
          const score = scores[client.id];
          const nFactures = facturesParClient(client.id).length;
          const ca = caParClient(client.id);

          return (
            <Grid item xs={12} sm={6} md={4} key={client.id}>
              <Card>
                <CardContent>
                  {/* En-tête client */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                    <Avatar sx={{ bgcolor: 'primary.light', color: 'primary.main', fontWeight: 700 }}>
                      {client.nom?.[0]?.toUpperCase()}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="subtitle2" fontWeight={700} noWrap>{client.nom}</Typography>
                      <Typography variant="caption" color="text.secondary" noWrap>{client.email}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <IconButton size="small" onClick={() => ouvrirDialog(client)}>
                        <Edit fontSize="small" />
                      </IconButton>
                      <IconButton size="small" color="error" onClick={() => supprimerClient(client.id)}>
                        <Delete fontSize="small" />
                      </IconButton>
                    </Box>
                  </Box>

                  <Typography variant="caption" color="text.secondary" display="block">
                    📞 {client.tel || '-'} &nbsp; 📍 {client.adresse || '-'}
                  </Typography>

                  <Divider sx={{ my: 1.5 }} />

                  {/* Stats */}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Factures</Typography>
                      <Typography variant="body2" fontWeight={600}>{nFactures}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">CA encaissé</Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {ca.toLocaleString('fr-MA')} MAD
                      </Typography>
                    </Box>
                  </Box>

                  {/* Score IA */}
                  {score ? (
                    <Box sx={{ p: 1.5, bgcolor: 'grey.50', borderRadius: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="caption" fontWeight={600}>Score de fiabilité</Typography>
                        <Chip label={`${score.score}/100 — ${score.niveau}`} size="small" color={scoreColor(score.score)} />
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={score.score}
                        color={scoreColor(score.score)}
                        sx={{ borderRadius: 1, mb: 0.5 }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        {score.explication}
                      </Typography>
                    </Box>
                  ) : (
                    <Button
                      fullWidth size="small" variant="outlined" color="secondary"
                      startIcon={scoreLoading === client.id ? null : <AutoAwesome />}
                      onClick={() => analyserScore(client)}
                      disabled={scoreLoading === client.id}
                    >
                      {scoreLoading === client.id ? 'Analyse...' : 'Score IA'}
                    </Button>
                  )}
                </CardContent>
              </Card>
            </Grid>
          );
        })}

        {clientsFiltres.length === 0 && (
          <Grid item xs={12}>
            <Typography color="text.secondary" textAlign="center" sx={{ py: 4 }}>
              Aucun client. Commencez par en ajouter un.
            </Typography>
          </Grid>
        )}
      </Grid>

      {/* Dialog ajout/modification */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{clientEdit ? 'Modifier le client' : 'Nouveau client'}</DialogTitle>
        <form onSubmit={formik.handleSubmit}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Nom complet *" name="nom" fullWidth
              value={formik.values.nom} onChange={formik.handleChange}
              error={formik.touched.nom && Boolean(formik.errors.nom)}
              helperText={formik.touched.nom && formik.errors.nom}
            />
            <TextField
              label="Email *" name="email" type="email" fullWidth
              value={formik.values.email} onChange={formik.handleChange}
              error={formik.touched.email && Boolean(formik.errors.email)}
              helperText={formik.touched.email && formik.errors.email}
            />
            <TextField
              label="Téléphone" name="tel" fullWidth
              value={formik.values.tel} onChange={formik.handleChange}
            />
            <TextField
              label="Adresse" name="adresse" fullWidth multiline rows={2}
              value={formik.values.adresse} onChange={formik.handleChange}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)}>Annuler</Button>
            <Button type="submit" variant="contained" disabled={formik.isSubmitting}>
              {clientEdit ? 'Modifier' : 'Ajouter'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default ClientsPage;
