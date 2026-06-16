// ============================================
// src/pages/ArticlesPage.jsx
// Gestion CRUD des articles et categories (Admin uniquement)
// ============================================
import React, { useEffect, useState } from 'react';
import {
  Box, Card, CardContent, Typography, Button, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, IconButton,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Select, MenuItem, FormControl, InputLabel, Chip, Grid
} from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { articlesService, categoriesService } from '../services/jsonService';

export const ArticlesPage = () => {
  const [articles, setArticles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [articleDialogOpen, setArticleDialogOpen] = useState(false);
  const [categorieDialogOpen, setCategorieDialogOpen] = useState(false);
  const [articleEdit, setArticleEdit] = useState(null);
  const [categorieEdit, setCategorieEdit] = useState(null);

  const charger = () => {
    articlesService.getAll().then(setArticles);
    categoriesService.getAll().then(setCategories);
  };

  useEffect(() => { charger(); }, []);

  const getCat = (id) => categories.find((c) => String(c.id) === String(id));

  const articleForm = useFormik({
    initialValues: { designation: '', prix_unitaire: 0, categorie_id: '', description: '' },
    validationSchema: Yup.object({
      designation: Yup.string().required('Désignation requise'),
      prix_unitaire: Yup.number().min(0).required(),
      categorie_id: Yup.number().required('Catégorie requise'),
    }),
    onSubmit: async (values) => {
      const payload = {
        ...values,
        prix_unitaire: Number(values.prix_unitaire),
        categorie_id: Number(values.categorie_id),
      };
      if (articleEdit) await articlesService.update(articleEdit.id, payload);
      else await articlesService.create(payload);
      charger();
      setArticleDialogOpen(false);
      setArticleEdit(null);
      articleForm.resetForm();
    },
  });

  const categorieForm = useFormik({
    initialValues: { nom: '', tva: 20, couleur: '#2563EB' },
    validationSchema: Yup.object({
      nom: Yup.string().required('Nom requis'),
      tva: Yup.number().min(0).max(100).required(),
      couleur: Yup.string().required('Couleur requise'),
    }),
    onSubmit: async (values) => {
      const payload = { ...values, tva: Number(values.tva) };
      if (categorieEdit) await categoriesService.update(categorieEdit.id, payload);
      else await categoriesService.create(payload);
      charger();
      setCategorieDialogOpen(false);
      setCategorieEdit(null);
      categorieForm.resetForm();
    },
  });

  const ouvrirArticle = (item = null) => {
    setArticleEdit(item);
    if (item) articleForm.setValues(item);
    else articleForm.resetForm();
    setArticleDialogOpen(true);
  };

  const ouvrirCategorie = (item = null) => {
    setCategorieEdit(item);
    if (item) categorieForm.setValues({
      nom: item.nom || '',
      tva: item.tva ?? 20,
      couleur: item.couleur || '#2563EB',
    });
    else categorieForm.resetForm();
    setCategorieDialogOpen(true);
  };

  const supprimerCategorie = async (categorie) => {
    await categoriesService.delete(categorie.id);
    charger();
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>Articles & Catégories</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<Add />} onClick={() => ouvrirCategorie()}>
            Nouvelle catégorie
          </Button>
          <Button variant="contained" startIcon={<Add />} onClick={() => ouvrirArticle()}>
            Nouvel article
          </Button>
        </Box>
      </Box>

      <Grid container spacing={2}>
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent sx={{ pb: 0 }}>
              <Typography variant="h6" gutterBottom>Articles</Typography>
            </CardContent>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 600, bgcolor: 'grey.50' } }}>
                    <TableCell>Désignation</TableCell>
                    <TableCell>Catégorie</TableCell>
                    <TableCell align="right">Prix HT</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {articles.map((article) => {
                    const cat = getCat(article.categorie_id);
                    return (
                      <TableRow key={article.id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>{article.designation}</Typography>
                        </TableCell>
                        <TableCell>
                          {cat && (
                            <Chip
                              label={`${cat.nom} (${cat.tva ?? 0}%)`}
                              size="small"
                              sx={{ bgcolor: `${cat.couleur || '#2563EB'}20`, color: cat.couleur || '#2563EB', fontWeight: 500 }}
                            />
                          )}
                        </TableCell>
                        <TableCell align="right">{Number(article.prix_unitaire || 0).toLocaleString('fr-MA')} MAD</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontSize: 12 }}>{article.description}</TableCell>
                        <TableCell align="center">
                          <IconButton size="small" onClick={() => ouvrirArticle(article)}>
                            <Edit fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={async () => { await articlesService.delete(article.id); charger(); }}
                          >
                            <Delete fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent sx={{ pb: 0 }}>
              <Typography variant="h6" gutterBottom>Catégories TVA</Typography>
            </CardContent>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 600, bgcolor: 'grey.50' } }}>
                    <TableCell>Nom</TableCell>
                    <TableCell align="right">TVA</TableCell>
                    <TableCell align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {categories.map((categorie) => (
                    <TableRow key={categorie.id} hover>
                      <TableCell>
                        <Chip
                          label={categorie.nom}
                          size="small"
                          sx={{ bgcolor: `${categorie.couleur || '#2563EB'}20`, color: categorie.couleur || '#2563EB', fontWeight: 500 }}
                        />
                      </TableCell>
                      <TableCell align="right">{categorie.tva ?? 0}%</TableCell>
                      <TableCell align="center">
                        <IconButton size="small" onClick={() => ouvrirCategorie(categorie)}>
                          <Edit fontSize="small" />
                        </IconButton>
                        <IconButton size="small" color="error" onClick={() => supprimerCategorie(categorie)}>
                          <Delete fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>
      </Grid>

      <Dialog open={articleDialogOpen} onClose={() => setArticleDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{articleEdit ? 'Modifier article' : 'Nouvel article'}</DialogTitle>
        <form onSubmit={articleForm.handleSubmit}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Désignation *"
              name="designation"
              fullWidth
              value={articleForm.values.designation}
              onChange={articleForm.handleChange}
              error={articleForm.touched.designation && Boolean(articleForm.errors.designation)}
              helperText={articleForm.touched.designation && articleForm.errors.designation}
            />
            <TextField
              label="Prix unitaire HT (MAD) *"
              name="prix_unitaire"
              type="number"
              fullWidth
              value={articleForm.values.prix_unitaire}
              onChange={articleForm.handleChange}
            />
            <FormControl fullWidth>
              <InputLabel>Catégorie *</InputLabel>
              <Select
                name="categorie_id"
                value={articleForm.values.categorie_id}
                onChange={articleForm.handleChange}
                label="Catégorie *"
              >
                {categories.map((categorie) => (
                  <MenuItem key={categorie.id} value={categorie.id}>{categorie.nom}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Description"
              name="description"
              fullWidth
              value={articleForm.values.description}
              onChange={articleForm.handleChange}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setArticleDialogOpen(false)}>Annuler</Button>
            <Button type="submit" variant="contained">Enregistrer</Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={categorieDialogOpen} onClose={() => setCategorieDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{categorieEdit ? 'Modifier catégorie' : 'Nouvelle catégorie'}</DialogTitle>
        <form onSubmit={categorieForm.handleSubmit}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Nom *"
              name="nom"
              fullWidth
              value={categorieForm.values.nom}
              onChange={categorieForm.handleChange}
              error={categorieForm.touched.nom && Boolean(categorieForm.errors.nom)}
              helperText={categorieForm.touched.nom && categorieForm.errors.nom}
            />
            <TextField
              label="TVA (%) *"
              name="tva"
              type="number"
              fullWidth
              value={categorieForm.values.tva}
              onChange={categorieForm.handleChange}
              inputProps={{ min: 0, max: 100 }}
            />
            <TextField
              label="Couleur"
              name="couleur"
              type="color"
              fullWidth
              value={categorieForm.values.couleur}
              onChange={categorieForm.handleChange}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCategorieDialogOpen(false)}>Annuler</Button>
            <Button type="submit" variant="contained">Enregistrer</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default ArticlesPage;
