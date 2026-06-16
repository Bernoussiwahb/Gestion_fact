// ============================================
// src/pages/NouvelleFacturePage.jsx
// Formulaire de création / modification de facture
// Inclut : IA génération, signature, calcul auto, PDF
// ============================================
import React, { useState, useEffect, useRef } from 'react';
import {
  Box, Grid, Card, CardContent, TextField, Button, Typography,
  Autocomplete, IconButton, Divider, Chip, Alert, CircularProgress,
  Select, MenuItem, FormControl, InputLabel, Tooltip, Dialog,
  DialogTitle, DialogContent, DialogActions, Slider
} from '@mui/material';
import {
  Add, Delete, PictureAsPdf, Send, AutoAwesome, Mic, MicOff,
  Draw, Refresh, Save, ArrowBack
} from '@mui/icons-material';
import { useNavigate, useParams } from 'react-router-dom';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useFactures } from '../hooks/useFactures';
import { useClients } from '../hooks/useClients';
import { articlesService, categoriesService, parametresService } from '../services/jsonService';
import { genererFactureDepuisTexte } from '../services/claudeService';
import { genererPDF } from '../services/pdfService';
import { getById } from '../services/firebase';

const NouvelleFacturePage = () => {
  const navigate = useNavigate();
  const { id } = useParams(); // Si modification
  const isEdit = Boolean(id);

  const { creerFacture, modifierFacture, calculerMontants } = useFactures();
  const { clients } = useClients();
  const [articles, setArticles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [params, setParams] = useState(null);

  // États IA
  const [aiTexte, setAiTexte] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [aiError, setAiError] = useState('');
  const [voiceActive, setVoiceActive] = useState(false);

  // Signature
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [signature, setSignature] = useState(null);
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Logo
  const [logo, setLogo] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const logoInputRef = useRef(null);

  // Calculs
  const [montants, setMontants] = useState({ total_ht: 0, montant_tva: 0, total_ttc: 0 });

  // Charge les articles et données initiales
  useEffect(() => {
    Promise.all([
      articlesService.getAll(),
      categoriesService.getAll(),
      parametresService.get(),
    ])
      .then(([articlesData, categoriesData, paramsData]) => {
        setArticles(articlesData);
        setCategories(categoriesData);
        setParams(paramsData);
      })
      .catch(console.error);
  }, []);

  // Formulaire Formik
  const formik = useFormik({
    initialValues: {
      client_id: '',
      client_nom: '',
      lignes: [{ designation: '', quantite: 1, prix_unitaire: 0, remise: 0, article_id: null }],
      remise_globale: 0,
      taux_tva: 20,
      methode: 'simple', // simple | remise_ligne | remise_globale | par_categorie
      notes: '',
    },
    validationSchema: Yup.object({
      client_id: Yup.string().required('Client requis'),
      lignes: Yup.array().of(
        Yup.object({
          designation: Yup.string().required('Désignation requise'),
          quantite: Yup.number().min(1).required(),
          prix_unitaire: Yup.number().min(0).required(),
        })
      ).min(1, 'Ajoutez au moins un article'),
    }),
    onSubmit: async (values) => {
      try {
        const dataFacture = {
          ...values,
          ...montants,
          signature,
          devise: params?.facture?.devise || 'MAD',
          societe_id: params?.societe_active_id || null,
        };

        if (isEdit) {
          await modifierFacture(id, dataFacture);
        } else {
          await creerFacture(dataFacture);
        }
        navigate('/factures');
      } catch (err) {
        console.error(err);
      }
    },
  });

  // Recalcule les montants à chaque changement
  useEffect(() => {
    const calc = calculerMontants(
      formik.values.lignes,
      formik.values.remise_globale,
      formik.values.taux_tva,
      { methode: formik.values.methode }
    );
    setMontants(calc);
  }, [formik.values.lignes, formik.values.remise_globale, formik.values.taux_tva, formik.values.methode]);

  useEffect(() => {
    if (!isEdit) return;
    getById('factures', id)
      .then((facture) => {
        if (!facture) return;
        formik.setValues({
          client_id: facture.client_id || '',
          client_nom: facture.client_nom || '',
          lignes: facture.lignes?.length
            ? facture.lignes
            : [{ designation: '', quantite: 1, prix_unitaire: 0, remise: 0, article_id: null }],
          remise_globale: facture.remise_globale || 0,
          taux_tva: facture.taux_tva || 20,
          methode: facture.methode || 'simple',
          notes: facture.notes || '',
        });
        setSignature(facture.signature || null);
      })
      .catch(console.error);
  }, [id, isEdit]);

  // ---- Gestion des lignes ----
  const ajouterLigne = () => {
    formik.setFieldValue('lignes', [
      ...formik.values.lignes,
      { designation: '', quantite: 1, prix_unitaire: 0, remise: 0, article_id: null },
    ]);
  };

  const supprimerLigne = (index) => {
    const lignes = formik.values.lignes.filter((_, i) => i !== index);
    formik.setFieldValue('lignes', lignes);
  };

  const updateLigne = (index, field, value) => {
    const lignes = [...formik.values.lignes];
    lignes[index] = { ...lignes[index], [field]: value };
    formik.setFieldValue('lignes', lignes);
  };

  const getTvaCategorie = (categorieId) => {
    const categorie = categories.find((c) => String(c.id) === String(categorieId));
    return categorie?.tva ?? formik.values.taux_tva;
  };

  const enrichirLignesAvecCategories = (lignes) =>
    lignes.map((ligne) => {
      const article = articles.find((a) =>
        String(a.id) === String(ligne.article_id) ||
        a.designation?.toLowerCase() === ligne.designation?.toLowerCase()
      );
      const categorieId = ligne.categorie_id ?? article?.categorie_id ?? null;
      return {
        ...ligne,
        categorie_id: categorieId,
        taux_tva: ligne.taux_tva ?? getTvaCategorie(categorieId),
      };
    });

  const selectionnerArticle = (index, article) => {
    if (!article) return;
    const lignes = [...formik.values.lignes];
    lignes[index] = {
      ...lignes[index],
      designation: article.designation,
      prix_unitaire: article.prix_unitaire,
      article_id: article.id,
      categorie_id: article.categorie_id,
      taux_tva: getTvaCategorie(article.categorie_id),
    };
    formik.setFieldValue('lignes', lignes);
  };

  // ---- IA : Génération depuis texte libre ----
  const genererDepuisIA = async () => {
    if (!aiTexte.trim()) return;
    setAiLoading(true);
    setAiError('');
    try {
      const result = await genererFactureDepuisTexte(aiTexte, articles, clients);
      if (result.lignes?.length) {
        formik.setFieldValue('lignes', enrichirLignesAvecCategories(result.lignes));
      }
      if (result.client_id) {
        formik.setFieldValue('client_id', result.client_id);
        formik.setFieldValue('client_nom', result.client_nom || '');
      } else if (result.client_nom) {
        const clientTrouve = clients.find((c) =>
          c.nom.toLowerCase().includes(result.client_nom.toLowerCase())
        );
        if (clientTrouve) {
          formik.setFieldValue('client_id', clientTrouve.id);
          formik.setFieldValue('client_nom', clientTrouve.nom);
        } else {
          formik.setFieldValue('client_nom', result.client_nom);
        }
      }
      setAiDialogOpen(false);
      setAiTexte('');
    } catch (err) {
      setAiError(err.message || 'Erreur lors de la génération IA');
    } finally {
      setAiLoading(false);
    }
  };

  // ---- Saisie vocale ----
  const toggleVoice = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert('La reconnaissance vocale n\'est pas supportée dans ce navigateur.');
      return;
    }
    if (voiceActive) {
      setVoiceActive(false);
      return;
    }
    const recognition = new window.webkitSpeechRecognition();
    recognition.lang = 'fr-FR';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (e) => {
      const texte = e.results[0][0].transcript;
      setAiTexte((prev) => prev + ' ' + texte);
      setVoiceActive(false);
    };
    recognition.onerror = () => setVoiceActive(false);
    recognition.start();
    setVoiceActive(true);
  };

  // ---- Signature numérique ----
  const startDraw = (e) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const stopDraw = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    setSignature(canvas.toDataURL());
  };

  const effacerSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignature(null);
  };

  // ---- Gestion du logo ----
  const handleLogoUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setLogo(e.target.result);
        setLogoPreview(e.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const supprimerLogo = () => {
    setLogo(null);
    setLogoPreview(null);
    if (logoInputRef.current) {
      logoInputRef.current.value = '';
    }
  };

  // ---- Gestion signature avec upload ----
  const handleSignatureUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setSignature(e.target.result);
        setSignatureOpen(false);
      };
      reader.readAsDataURL(file);
    }
  };

  // ---- Génération PDF ----
  const genererPDFFacture = () => {
    const client = clients.find((c) => c.id === formik.values.client_id);
    if (!client) return;
    const societes = params?.societes || [];
    const entrepriseActive = societes.find((s) => s.id === params?.societe_active_id) || params?.entreprise || {};
    const devise = params?.facture?.devise || 'MAD';
    genererPDF(
      { ...formik.values, ...montants, numero: 'APERCU', date_creation: new Date().toISOString(), signature, devise },
      client,
      formik.values.lignes,
      { ...entrepriseActive, logo: logo || entrepriseActive.logo, devise }
    );
  };

  const clientSelectionne = clients.find((c) => String(c.id) === String(formik.values.client_id));

  return (
    <Box component="form" onSubmit={formik.handleSubmit}>
      {/* En-tête */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton onClick={() => navigate('/factures')} size="small">
            <ArrowBack />
          </IconButton>
          <Typography variant="h5" fontWeight={700}>
            {isEdit ? 'Modifier la facture' : 'Nouvelle facture'}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<AutoAwesome />}
            onClick={() => setAiDialogOpen(true)}
            color="secondary"
          >
            Générer avec IA
          </Button>
          <Button
            variant="outlined"
            startIcon={<PictureAsPdf />}
            onClick={genererPDFFacture}
            disabled={!formik.values.client_id}
          >
            Aperçu PDF
          </Button>
          <Button
            type="submit"
            variant="contained"
            startIcon={<Save />}
            disabled={formik.isSubmitting}
          >
            {formik.isSubmitting ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </Box>
      </Box>

      <Grid container spacing={3}>
        {/* Colonne gauche : Client + Articles */}
        <Grid item xs={12} md={8}>
          {/* Sélection client */}
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Client
              </Typography>
              <Autocomplete
                options={clients}
                value={clientSelectionne || null}
                getOptionLabel={(c) => `${c.nom} — ${c.email || ''}`}
                onChange={(_, val) => {
                  formik.setFieldValue('client_id', val?.id || '');
                  formik.setFieldValue('client_nom', val?.nom || '');
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Sélectionner un client"
                    error={formik.touched.client_id && Boolean(formik.errors.client_id)}
                    helperText={formik.touched.client_id && formik.errors.client_id}
                  />
                )}
              />
              {clientSelectionne && (
                <Box sx={{ mt: 1.5, p: 1.5, bgcolor: 'primary.50', borderRadius: 2, display: 'flex', gap: 3 }}>
                  <Typography variant="caption" color="text.secondary">
                    📧 {clientSelectionne.email}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    📞 {clientSelectionne.tel}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    📍 {clientSelectionne.adresse}
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Lignes de facture */}
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">Articles & Services</Typography>
                <Button startIcon={<Add />} onClick={ajouterLigne} size="small">
                  Ajouter une ligne
                </Button>
              </Box>

              {/* En-tête du tableau Excel-like */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '40px 3fr 80px 100px 80px 40px',
                  gap: 0,
                  mb: 0,
                  backgroundColor: 'primary.main',
                  color: 'primary.contrastText',
                  border: '1px solid #E2E8F0',
                  '& > *': {
                    borderRight: '1px solid rgba(255,255,255,0.2)',
                    padding: '12px 8px',
                    fontWeight: 'bold',
                    fontSize: '0.875rem',
                    display: 'flex',
                    alignItems: 'center',
                    '&:last-child': {
                      borderRight: 'none'
                    }
                  }
                }}
              >
                <Box sx={{ justifyContent: 'center' }}>N°</Box>
                <Box>DÉSIGNATION</Box>
                <Box sx={{ justifyContent: 'center' }}>QTÉ</Box>
                <Box sx={{ justifyContent: 'center' }}>P.U. HT (MAD)</Box>
                <Box sx={{ justifyContent: 'center' }}>REMISE %</Box>
                <Box sx={{ justifyContent: 'center' }}>ACTION</Box>
              </Box>

              {formik.values.lignes.map((ligne, index) => (
                <Box
                  key={index}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '40px 3fr 80px 100px 80px 40px',
                    gap: 0,
                    mb: 0,
                    border: '1px solid #E2E8F0',
                    borderBottom: index === formik.values.lignes.length - 1 ? '1px solid #E2E8F0' : 'none',
                    '& > *': {
                      borderRight: '1px solid #E2E8F0',
                      padding: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      '&:last-child': {
                        borderRight: 'none'
                      }
                    }
                  }}
                >
                  {/* Numéro de ligne */}
                  <Box sx={{ justifyContent: 'center', fontWeight: 'bold', color: 'text.secondary' }}>
                    {index + 1}
                  </Box>

                  {/* Désignation avec autocomplétion */}
                  <Box>
                    <Autocomplete
                      freeSolo
                      options={articles}
                      getOptionLabel={(a) => (typeof a === 'string' ? a : a.designation)}
                      inputValue={ligne.designation}
                      onInputChange={(_, val) => updateLigne(index, 'designation', val)}
                      onChange={(_, val) => {
                        if (val && typeof val === 'object') selectionnerArticle(index, val);
                      }}
                      renderInput={(params) => (
                        <TextField {...params} placeholder="Désignation" size="small" fullWidth />
                      )}
                      size="small"
                      fullWidth
                    />
                    {formik.values.methode === 'par_categorie' && (
                      <Typography variant="caption" color="text.secondary">
                        TVA categorie: {ligne.taux_tva ?? formik.values.taux_tva}%
                      </Typography>
                    )}
                  </Box>

                  {/* Quantité */}
                  <Box>
                    <TextField
                      placeholder="Qté"
                      type="number"
                      size="small"
                      value={ligne.quantite}
                      onChange={(e) => updateLigne(index, 'quantite', Number(e.target.value))}
                      inputProps={{ min: 1 }}
                      fullWidth
                    />
                  </Box>

                  {/* Prix unitaire */}
                  <Box>
                    <TextField
                      placeholder="P.U. (MAD)"
                      type="number"
                      size="small"
                      value={ligne.prix_unitaire}
                      onChange={(e) => updateLigne(index, 'prix_unitaire', Number(e.target.value))}
                      inputProps={{ min: 0, step: 0.01 }}
                      fullWidth
                    />
                  </Box>

                  {/* Remise */}
                  <Box>
                    <TextField
                      placeholder="Remise %"
                      type="number"
                      size="small"
                      value={ligne.remise}
                      onChange={(e) => updateLigne(index, 'remise', Number(e.target.value))}
                      inputProps={{ min: 0, max: 100 }}
                      fullWidth
                    />
                  </Box>

                  {/* Bouton supprimer */}
                  <Box sx={{ justifyContent: 'center' }}>
                    <IconButton
                      onClick={() => supprimerLigne(index)}
                      color="error"
                      disabled={formik.values.lignes.length === 1}
                      size="small"
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </Box>
                </Box>
              ))}
            </CardContent>
          </Card>

          {/* Notes */}
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>Notes & Conditions</Typography>
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Notes (optionnel)"
                name="notes"
                value={formik.values.notes}
                onChange={formik.handleChange}
                placeholder="Conditions de paiement, remarques..."
              />
            </CardContent>
          </Card>
        </Grid>

        {/* Colonne droite : Récap + Options */}
        <Grid item xs={12} md={4}>
          {/* Récapitulatif des montants */}
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Récapitulatif</Typography>

              <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                <InputLabel>Méthode de calcul</InputLabel>
                <Select
                  name="methode"
                  value={formik.values.methode}
                  onChange={formik.handleChange}
                  label="Méthode de calcul"
                >
                  <MenuItem value="simple">Simple HT + TVA</MenuItem>
                  <MenuItem value="remise_ligne">Remise par ligne</MenuItem>
                  <MenuItem value="remise_globale">Remise globale</MenuItem>
                  <MenuItem value="par_categorie">TVA par catégorie</MenuItem>
                </Select>
              </FormControl>

              <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                <InputLabel>Taux TVA</InputLabel>
                <Select
                  name="taux_tva"
                  value={formik.values.taux_tva}
                  onChange={formik.handleChange}
                  label="Taux TVA"
                >
                  <MenuItem value={0}>0% (Exonéré)</MenuItem>
                  <MenuItem value={10}>10% (Services)</MenuItem>
                  <MenuItem value={14}>14%</MenuItem>
                  <MenuItem value={20}>20% (Standard)</MenuItem>
                </Select>
              </FormControl>

              {formik.values.methode === 'remise_globale' && (
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" gutterBottom>
                    Remise globale : {formik.values.remise_globale}%
                  </Typography>
                  <Slider
                    name="remise_globale"
                    value={formik.values.remise_globale}
                    onChange={(_, v) => formik.setFieldValue('remise_globale', v)}
                    min={0} max={50} step={1}
                    marks={[{value:0,label:'0%'},{value:25,label:'25%'},{value:50,label:'50%'}]}
                  />
                </Box>
              )}

              <Divider sx={{ my: 1.5 }} />

              {/* Montants calculés */}
              {[
                { label: 'Total HT', value: montants.total_ht },
                { label: `TVA (${montants.taux_tva_label || `${formik.values.taux_tva}%`})`, value: montants.montant_tva },
              ].map(({ label, value }) => (
                <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2" color="text.secondary">{label}</Typography>
                  <Typography variant="body2">
                    {value?.toLocaleString('fr-MA')} MAD
                  </Typography>
                </Box>
              ))}

              <Divider sx={{ my: 1 }} />
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle1" fontWeight={700} color="primary">
                  TOTAL TTC
                </Typography>
                <Typography variant="h6" fontWeight={700} color="primary">
                  {montants.total_ttc?.toLocaleString('fr-MA')} MAD
                </Typography>
              </Box>
            </CardContent>
          </Card>

          {/* Logo de l'entreprise */}
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Logo de l'entreprise</Typography>
              {logoPreview ? (
                <Box>
                  <img
                    src={logoPreview}
                    alt="Logo entreprise"
                    style={{
                      width: '100%',
                      maxHeight: '100px',
                      objectFit: 'contain',
                      border: '1px solid #E2E8F0',
                      borderRadius: 8,
                      marginBottom: '8px'
                    }}
                  />
                  <Button
                    fullWidth
                    size="small"
                    variant="outlined"
                    color="error"
                    onClick={supprimerLogo}
                  >
                    Supprimer le logo
                  </Button>
                </Box>
              ) : (
                <Box>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    style={{ display: 'none' }}
                  />
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<Add />}
                    onClick={() => logoInputRef.current?.click()}
                  >
                    Ajouter un logo
                  </Button>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                    Formats acceptés: PNG, JPG, JPEG (max 2MB)
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Signature numérique */}
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Signature numérique</Typography>
              {signature ? (
                <Box>
                  <img src={signature} alt="Signature" style={{ width: '100%', border: '1px solid #E2E8F0', borderRadius: 8 }} />
                  <Button
                    fullWidth size="small" variant="outlined" color="error"
                    onClick={() => setSignature(null)} sx={{ mt: 1 }}
                  >
                    Effacer la signature
                  </Button>
                </Box>
              ) : (
                <Button
                  fullWidth variant="outlined" startIcon={<Draw />}
                  onClick={() => setSignatureOpen(true)}
                >
                  Ajouter une signature
                </Button>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ---- DIALOG IA ---- */}
      <Dialog open={aiDialogOpen} onClose={() => { setAiDialogOpen(false); setAiError(''); }} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AutoAwesome color="secondary" />
            Générer une facture avec l'IA
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Décrivez la facture en langage naturel. L'IA remplira automatiquement les champs.
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={4}
            value={aiTexte}
            onChange={(e) => setAiTexte(e.target.value)}
            placeholder={`Exemple : "Facture pour Ahmed Benali, 3 laptops Dell à 8500 MAD chacun et 2 jours de formation React à 3000 MAD par jour, avec remise de 5%"`}
          />
          <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
            <Tooltip title={voiceActive ? 'Arrêter' : 'Saisir à la voix'}>
              <IconButton onClick={toggleVoice} color={voiceActive ? 'error' : 'default'} size="small">
                {voiceActive ? <MicOff /> : <Mic />}
              </IconButton>
            </Tooltip>
            {voiceActive && (
              <Typography variant="caption" color="error" sx={{ alignSelf: 'center' }}>
                Parlez maintenant...
              </Typography>
            )}
          </Box>
          {aiError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {aiError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAiDialogOpen(false)}>Annuler</Button>
          <Button
            variant="contained"
            onClick={genererDepuisIA}
            disabled={aiLoading || !aiTexte.trim()}
            startIcon={aiLoading ? <CircularProgress size={16} /> : <AutoAwesome />}
          >
            {aiLoading ? 'Génération...' : 'Générer'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ---- DIALOG SIGNATURE ---- */}
      <Dialog open={signatureOpen} onClose={() => setSignatureOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Signature numérique</DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2 }}>
            <input
              type="file"
              accept="image/*"
              onChange={handleSignatureUpload}
              style={{ display: 'none' }}
              id="signature-upload"
            />
            <Button
              fullWidth
              variant="outlined"
              startIcon={<Add />}
              onClick={() => document.getElementById('signature-upload').click()}
              sx={{ mb: 2 }}
            >
              Importer une image de signature
            </Button>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, textAlign: 'center' }}>
              ou dessiner ci-dessous :
            </Typography>
          </Box>
          <Box sx={{ border: '1px solid #E2E8F0', borderRadius: 2, overflow: 'hidden', cursor: 'crosshair' }}>
            <canvas
              ref={canvasRef}
              width={500}
              height={150}
              onMouseDown={startDraw}
              onMouseMove={draw}
              onMouseUp={stopDraw}
              onMouseLeave={stopDraw}
              style={{ display: 'block', width: '100%' }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={effacerSignature} startIcon={<Refresh />}>Effacer</Button>
          <Button onClick={() => setSignatureOpen(false)}>Annuler</Button>
          <Button variant="contained" onClick={() => setSignatureOpen(false)}>
            Valider la signature
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default NouvelleFacturePage;
