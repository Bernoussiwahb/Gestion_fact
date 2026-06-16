// ============================================
// src/pages/FacturesPage.jsx
// Liste des factures avec filtres, workflow, export et email.
// ============================================
import React, { useEffect, useState } from 'react';
import {
  Box, Card, CardContent, Typography, Button, Chip, TextField,
  Select, MenuItem, FormControl, InputLabel, IconButton, Tooltip,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Dialog, DialogTitle, DialogContent, DialogActions, Alert
} from '@mui/material';
import {
  Add, PictureAsPdf, Email, CheckCircle, Cancel, Search,
  Edit, Paid, FileDownload
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useFactures } from '../hooks/useFactures';
import { useClients } from '../hooks/useClients';
import { useAuth } from '../hooks/useAuth';
import { genererEmailRelance } from '../services/claudeService';
import { genererPDF } from '../services/pdfService';
import { parametresService } from '../services/jsonService';
import { exportFacturesExcel } from '../services/exportService';

const statutConfig = {
  en_attente: { label: 'En attente', color: 'warning' },
  validee: { label: 'Validée', color: 'info' },
  payee: { label: 'Payée', color: 'success' },
  rejetee: { label: 'Rejetée', color: 'error' },
};

const toInputDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const toIsoDate = (value) => (value ? new Date(`${value}T12:00:00`).toISOString() : null);

const FacturesPage = () => {
  const navigate = useNavigate();
  const {
    factures,
    validerFacture,
    rejeterFacture,
    marquerPayee,
    modifierFacture,
  } = useFactures();
  const { clients } = useClients();
  const { user, isAdmin } = useAuth();

  const [params, setParams] = useState(null);
  const [search, setSearch] = useState('');
  const [filtreStatut, setFiltreStatut] = useState('');
  const [message, setMessage] = useState('');
  const [rejetDialog, setRejetDialog] = useState({ open: false, id: null });
  const [motifRejet, setMotifRejet] = useState('');
  const [suiviDialog, setSuiviDialog] = useState({ open: false, facture: null });
  const [suiviData, setSuiviData] = useState({
    date_depot: '',
    date_encaissement: '',
    type_virement: '',
  });
  const [emailDialog, setEmailDialog] = useState({ open: false, facture: null });
  const [emailData, setEmailData] = useState({ sujet: '', corps: '' });
  const [emailLoading, setEmailLoading] = useState(false);

  useEffect(() => {
    parametresService.get().then(setParams).catch(console.error);
  }, []);

  const devise = params?.facture?.devise || 'MAD';
  const entrepriseActive =
    params?.societes?.find((societe) => societe.id === params?.societe_active_id) ||
    params?.entreprise ||
    {};

  const afficherMessage = (texte) => {
    setMessage(texte);
    window.setTimeout(() => setMessage(''), 3500);
  };

  const facturesFiltrees = factures.filter((f) => {
    const matchSearch =
      !search ||
      f.numero?.toLowerCase().includes(search.toLowerCase()) ||
      f.client_nom?.toLowerCase().includes(search.toLowerCase());
    const matchStatut = !filtreStatut || f.statut === filtreStatut;
    return matchSearch && matchStatut;
  });

  const lancerEmailRelance = async (facture) => {
    const client = clients.find((c) => String(c.id) === String(facture.client_id));
    if (!client) {
      afficherMessage('Client introuvable pour cette facture.');
      return;
    }

    setEmailLoading(true);
    const joursRetard = facture.date_creation
      ? Math.floor((new Date() - new Date(facture.date_creation)) / (1000 * 60 * 60 * 24))
      : 0;

    try {
      const email = await genererEmailRelance(facture, client, joursRetard);
      setEmailData(email);
      setEmailDialog({ open: true, facture });
    } catch {
      setEmailData({
        sujet: `Relance - Facture ${facture.numero}`,
        corps: 'Erreur lors de la génération. Vérifiez votre clé API.',
      });
      setEmailDialog({ open: true, facture });
    } finally {
      setEmailLoading(false);
    }
  };

  const handleValider = async (id) => {
    await validerFacture(id, user.uid);
    afficherMessage('Facture validée.');
  };

  const handleRejeter = async () => {
    await rejeterFacture(rejetDialog.id, motifRejet);
    setRejetDialog({ open: false, id: null });
    setMotifRejet('');
    afficherMessage('Facture rejetée.');
  };

  const ouvrirSuivi = (facture) => {
    setSuiviData({
      date_depot: toInputDate(facture.date_depot),
      date_encaissement: toInputDate(facture.date_encaissement),
      type_virement: facture.type_virement || '',
    });
    setSuiviDialog({ open: true, facture });
  };

  const enregistrerSuivi = async () => {
    const facture = suiviDialog.facture;
    const payload = {
      date_depot: toIsoDate(suiviData.date_depot),
      date_encaissement: toIsoDate(suiviData.date_encaissement),
      type_virement: suiviData.type_virement,
      workflow_message: suiviData.date_encaissement
        ? 'Paiement enregistré.'
        : 'Suivi de dépôt mis à jour.',
    };

    if (suiviData.date_encaissement) {
      await marquerPayee(facture.id, {
        dateDepot: payload.date_depot,
        dateEncaissement: payload.date_encaissement,
        typeVirement: payload.type_virement,
      });
    } else {
      await modifierFacture(facture.id, payload);
    }

    setSuiviDialog({ open: false, facture: null });
    afficherMessage('Suivi de facture mis à jour.');
  };

  const envoyerMail = () => {
    const facture = emailDialog.facture;
    const client = clients.find((c) => String(c.id) === String(facture?.client_id));
    if (!client?.email) {
      afficherMessage('Adresse email client manquante.');
      return;
    }

    const subject = encodeURIComponent(emailData.sujet);
    const body = encodeURIComponent(emailData.corps);
    window.location.href = `mailto:${client.email}?subject=${subject}&body=${body}`;
    setEmailDialog({ open: false, facture: null });
  };

  const handlePDF = (facture) => {
    const client = clients.find((c) => String(c.id) === String(facture.client_id)) || { nom: facture.client_nom };
    genererPDF(
      { ...facture, devise },
      client,
      facture.lignes || [],
      { ...entrepriseActive, devise }
    );
  };

  const handleExport = () => {
    exportFacturesExcel(facturesFiltrees, clients, devise);
    afficherMessage('Export Excel généré.');
  };

  const fmt = (value) => `${Number(value || 0).toLocaleString('fr-MA')} ${devise}`;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>Factures</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<FileDownload />} onClick={handleExport}>
            Export Excel
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => navigate('/factures/nouvelle')}
          >
            Nouvelle facture
          </Button>
        </Box>
      </Box>

      {message && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              size="small"
              placeholder="Rechercher par n° ou client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{ startAdornment: <Search sx={{ color: 'text.secondary', mr: 1, fontSize: 18 }} /> }}
              sx={{ flex: 1, maxWidth: 320 }}
            />
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Statut</InputLabel>
              <Select
                value={filtreStatut}
                onChange={(e) => setFiltreStatut(e.target.value)}
                label="Statut"
              >
                <MenuItem value="">Tous</MenuItem>
                {Object.entries(statutConfig).map(([val, { label }]) => (
                  <MenuItem key={val} value={val}>{label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Typography variant="body2" color="text.secondary">
              {facturesFiltrees.length} facture(s)
            </Typography>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 600, bgcolor: 'grey.50' } }}>
                <TableCell>N° Facture</TableCell>
                <TableCell>Client</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Dépôt</TableCell>
                <TableCell>Encaissement</TableCell>
                <TableCell align="right">Montant TTC</TableCell>
                <TableCell>Statut</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {facturesFiltrees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    Aucune facture trouvée
                  </TableCell>
                </TableRow>
              ) : (
                facturesFiltrees.map((f) => {
                  const statut = statutConfig[f.statut] || statutConfig.en_attente;
                  return (
                    <TableRow key={f.id} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>{f.numero}</Typography>
                        {f.workflow_message && (
                          <Typography variant="caption" color="text.secondary">{f.workflow_message}</Typography>
                        )}
                      </TableCell>
                      <TableCell>{f.client_nom}</TableCell>
                      <TableCell>{f.date_creation ? format(new Date(f.date_creation), 'dd/MM/yyyy') : '-'}</TableCell>
                      <TableCell>{f.date_depot ? format(new Date(f.date_depot), 'dd/MM/yyyy') : '-'}</TableCell>
                      <TableCell>{f.date_encaissement ? format(new Date(f.date_encaissement), 'dd/MM/yyyy') : '-'}</TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" fontWeight={600}>{fmt(f.total_ttc)}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={statut.label} color={statut.color} size="small" />
                      </TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5 }}>
                          <Tooltip title="Modifier">
                            <IconButton size="small" onClick={() => navigate(`/factures/modifier/${f.id}`)}>
                              <Edit fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title="Télécharger PDF">
                            <IconButton size="small" onClick={() => handlePDF(f)} color="primary">
                              <PictureAsPdf fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          {f.statut !== 'payee' && f.statut !== 'rejetee' && (
                            <Tooltip title="Suivi paiement">
                              <IconButton size="small" onClick={() => ouvrirSuivi(f)} color="success">
                                <Paid fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}

                          {['en_attente', 'validee'].includes(f.statut) && (
                            <Tooltip title="Email de relance">
                              <IconButton
                                size="small"
                                onClick={() => lancerEmailRelance(f)}
                                color="secondary"
                                disabled={emailLoading}
                              >
                                <Email fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}

                          {isAdmin && f.statut === 'en_attente' && (
                            <Tooltip title="Valider">
                              <IconButton size="small" onClick={() => handleValider(f.id)} color="success">
                                <CheckCircle fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}

                          {isAdmin && f.statut === 'en_attente' && (
                            <Tooltip title="Rejeter">
                              <IconButton
                                size="small"
                                onClick={() => setRejetDialog({ open: true, id: f.id })}
                                color="error"
                              >
                                <Cancel fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={rejetDialog.open} onClose={() => setRejetDialog({ open: false, id: null })}>
        <DialogTitle>Motif du rejet</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Expliquez le motif"
            value={motifRejet}
            onChange={(e) => setMotifRejet(e.target.value)}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejetDialog({ open: false, id: null })}>Annuler</Button>
          <Button variant="contained" color="error" onClick={handleRejeter} disabled={!motifRejet}>
            Rejeter
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={suiviDialog.open} onClose={() => setSuiviDialog({ open: false, facture: null })} maxWidth="xs" fullWidth>
        <DialogTitle>Suivi paiement</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField
            label="Date de dépôt"
            type="date"
            value={suiviData.date_depot}
            onChange={(e) => setSuiviData({ ...suiviData, date_depot: e.target.value })}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label="Date d'encaissement"
            type="date"
            value={suiviData.date_encaissement}
            onChange={(e) => setSuiviData({ ...suiviData, date_encaissement: e.target.value })}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label="Type de virement"
            value={suiviData.type_virement}
            onChange={(e) => setSuiviData({ ...suiviData, type_virement: e.target.value })}
            placeholder="Virement bancaire, chèque, espèces..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSuiviDialog({ open: false, facture: null })}>Annuler</Button>
          <Button variant="contained" onClick={enregistrerSuivi}>
            Enregistrer
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={emailDialog.open} onClose={() => setEmailDialog({ open: false, facture: null })} maxWidth="sm" fullWidth>
        <DialogTitle>Email de relance</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth label="Objet" value={emailData.sujet}
            onChange={(e) => setEmailData({ ...emailData, sujet: e.target.value })}
            sx={{ mb: 2, mt: 1 }}
          />
          <TextField
            fullWidth multiline rows={8} label="Corps de l'email"
            value={emailData.corps}
            onChange={(e) => setEmailData({ ...emailData, corps: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEmailDialog({ open: false, facture: null })}>Fermer</Button>
          <Button variant="contained" startIcon={<Email />} onClick={envoyerMail}>
            Envoyer par email
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default FacturesPage;
