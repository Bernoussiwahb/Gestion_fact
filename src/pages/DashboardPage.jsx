// ============================================
// src/pages/DashboardPage.jsx
// Tableau de bord avec KPIs, graphiques et analyse IA
// ============================================
import React, { useState, useEffect } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, Button, Chip,
  CircularProgress, Alert, Skeleton, Avatar, Divider
} from '@mui/material';
import {
  TrendingUp, Receipt, People, Pending, CheckCircle, Cancel,
  AutoAwesome, Refresh
} from '@mui/icons-material';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { useFactures } from '../hooks/useFactures';
import { useClients } from '../hooks/useClients';
import { analyserDashboard } from '../services/claudeService';
import { parametresService } from '../services/jsonService';
import { format, subMonths, startOfMonth } from 'date-fns';
import { fr } from 'date-fns/locale';

// Couleurs graphiques
const COLORS = ['#2563EB', '#10B981', '#F59E0B', '#EF4444'];

// Composant carte KPI
const KpiCard = ({ title, value, subtitle, icon, color, loading }) => (
  <Card>
    <CardContent sx={{ p: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            {title}
          </Typography>
          {loading ? (
            <Skeleton width={80} height={36} />
          ) : (
            <Typography variant="h5" fontWeight={700} color={color || 'text.primary'}>
              {value}
            </Typography>
          )}
          {subtitle && (
            <Typography variant="caption" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </Box>
        <Avatar sx={{ bgcolor: `${color || '#2563EB'}20`, color: color || 'primary.main', width: 44, height: 44 }}>
          {icon}
        </Avatar>
      </Box>
    </CardContent>
  </Card>
);

const DashboardPage = () => {
  const { factures, stats, loading } = useFactures();
  const { clients } = useClients();
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [devise, setDevise] = useState('MAD');

  useEffect(() => {
    parametresService.get()
      .then((params) => setDevise(params?.facture?.devise || 'MAD'))
      .catch(() => setDevise('MAD'));
  }, []);

  // ---- Données pour les graphiques ----
  // Évolution mensuelle sur 6 mois
  const donneesParMois = Array.from({ length: 6 }, (_, i) => {
    const date = subMonths(new Date(), 5 - i);
    const moisLabel = format(date, 'MMM', { locale: fr });
    const debut = startOfMonth(date).toISOString();
    const fin = startOfMonth(subMonths(date, -1)).toISOString();

    const facturesMois = factures.filter(
      (f) => f.created_at >= debut && f.created_at < fin
    );
    const encaisse = facturesMois
      .filter((f) => f.statut === 'payee')
      .reduce((a, f) => a + (f.total_ttc || 0), 0);

    return {
      mois: moisLabel,
      factures: facturesMois.length,
      encaisse: Math.round(encaisse),
    };
  });

  // Répartition par statut pour le camembert
  const donneesStatut = [
    { name: 'Payées', value: stats.payees, color: '#10B981' },
    { name: 'En attente', value: stats.enAttente, color: '#F59E0B' },
    { name: 'Rejetées', value: stats.rejetees, color: '#EF4444' },
  ].filter((d) => d.value > 0);

  // ---- Analyse IA ----
  const lancerAnalyseIA = async () => {
    setAiLoading(true);
    try {
      const analyse = await analyserDashboard({
        totalFactures: stats.totalFactures,
        totalEncaisse: stats.totalEncaisse,
        enAttente: stats.enAttente,
        montantEnAttente: stats.montantEnAttente,
        rejetees: stats.rejetees,
        nouveauxClients: clients.length,
        moisPrecedentEncaisse: donneesParMois[4]?.encaisse || 0,
      });
      setAiAnalysis(analyse);
    } catch {
      setAiAnalysis("Impossible de générer l'analyse. Vérifiez votre clé API Claude.");
    } finally {
      setAiLoading(false);
    }
  };

  // Formatage montant
  const fmt = (n) => `${n?.toLocaleString('fr-MA', { maximumFractionDigits: 0 })} ${devise}`;

  return (
    <Box>
      {/* En-tête */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>
            Tableau de bord
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {format(new Date(), "EEEE dd MMMM yyyy", { locale: fr })}
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={aiLoading ? <CircularProgress size={16} /> : <AutoAwesome />}
          onClick={lancerAnalyseIA}
          disabled={aiLoading}
          color="secondary"
        >
          Analyser avec IA
        </Button>
      </Box>

      {/* Analyse IA */}
      {aiAnalysis && (
        <Alert
          severity="info"
          icon={<AutoAwesome />}
          sx={{ mb: 3, '& .MuiAlert-message': { fontSize: 14 } }}
          onClose={() => setAiAnalysis('')}
        >
          <strong>Analyse IA :</strong> {aiAnalysis}
        </Alert>
      )}

      {/* KPIs */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard
            title="Total factures"
            value={stats.totalFactures}
            subtitle="Toutes périodes"
            icon={<Receipt />}
            color="#2563EB"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard
            title="Total encaissé"
            value={fmt(stats.totalEncaisse)}
            subtitle="Factures payées"
            icon={<TrendingUp />}
            color="#10B981"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard
            title="En attente"
            value={`${stats.enAttente} (${fmt(stats.montantEnAttente)})`}
            subtitle="À encaisser"
            icon={<Pending />}
            color="#F59E0B"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard
            title="Rejetées"
            value={stats.rejetees}
            subtitle="Factures rejetées"
            icon={<Cancel />}
            color="#EF4444"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard
            title="Montant moyen"
            value={fmt(stats.montantMoyen)}
            subtitle="Par facture"
            icon={<TrendingUp />}
            color="#14B8A6"
            loading={loading}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2}>
          <KpiCard
            title="Clients actifs"
            value={clients.length}
            subtitle="Clients enregistrés"
            icon={<People />}
            color="#8B5CF6"
            loading={loading}
          />
        </Grid>
      </Grid>

      {/* Graphiques */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {/* Évolution mensuelle */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Évolution des encaissements
              </Typography>
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={donneesParMois}>
                  <defs>
                    <linearGradient id="colorEncaisse" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="mois" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(v) => [`${v.toLocaleString()} ${devise}`, 'Encaissé']}
                  />
                  <Area
                    type="monotone"
                    dataKey="encaisse"
                    stroke="#2563EB"
                    strokeWidth={2}
                    fill="url(#colorEncaisse)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Répartition par statut */}
        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Répartition statuts
              </Typography>
              {donneesStatut.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={donneesStatut}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {donneesStatut.map((entry, index) => (
                          <Cell key={index} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    {donneesStatut.map((d) => (
                      <Box key={d.name} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: d.color }} />
                        <Typography variant="caption">{d.name}: {d.value}</Typography>
                      </Box>
                    ))}
                  </Box>
                </>
              ) : (
                <Typography color="text.secondary" variant="body2" sx={{ mt: 4, textAlign: 'center' }}>
                  Aucune facture pour l'instant
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Dernières factures */}
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Dernières factures
          </Typography>
          <Divider sx={{ mb: 2 }} />
          {loading ? (
            <Box>
              {[1, 2, 3].map((i) => <Skeleton key={i} height={48} sx={{ mb: 1 }} />)}
            </Box>
          ) : factures.length === 0 ? (
            <Typography color="text.secondary" variant="body2" sx={{ py: 3, textAlign: 'center' }}>
              Aucune facture. Créez votre première facture !
            </Typography>
          ) : (
            factures.slice(0, 5).map((f) => (
              <Box
                key={f.id}
                sx={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  py: 1.5, borderBottom: '1px solid', borderColor: 'divider',
                  '&:last-child': { borderBottom: 'none' }
                }}
              >
                <Box>
                  <Typography variant="body2" fontWeight={600}>
                    {f.numero}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {f.client_nom || 'Client'} — {f.date_creation ? format(new Date(f.date_creation), 'dd/MM/yyyy') : ''}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {fmt(f.total_ttc)}
                  </Typography>
                  <Chip
                    label={f.statut?.replace('_', ' ')}
                    size="small"
                    color={
                      f.statut === 'payee' ? 'success'
                      : f.statut === 'rejetee' ? 'error'
                      : 'warning'
                    }
                  />
                </Box>
              </Box>
            ))
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default DashboardPage;
