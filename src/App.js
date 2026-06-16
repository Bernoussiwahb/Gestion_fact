// ============================================
// src/App.js
// Point d'entrée principal — Router + Providers
// ============================================
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme, CssBaseline, Box, CircularProgress } from '@mui/material';
import { AuthProvider, useAuth } from './hooks/useAuth';

// Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import FacturesPage from './pages/FacturesPage';
import NouvelleFacturePage from './pages/NouvelleFacturePage';
import ClientsPage from './pages/ClientsPage';
import ArticlesPage from './pages/ArticlesPage';
import ParametresPage from './pages/ParametresPage';
import ChatAIPage from './pages/ChatAIPage';

// Layout
import MainLayout from './components/layout/MainLayout';

// ============================================
// THÈME MATERIAL UI PERSONNALISÉ
// ============================================
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#2563EB',       // Bleu principal
      light: '#3B82F6',
      dark: '#1D4ED8',
    },
    secondary: {
      main: '#10B981',       // Vert succès
    },
    warning: {
      main: '#F59E0B',
    },
    error: {
      main: '#EF4444',
    },
    background: {
      default: '#F8FAFC',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#0F172A',
      secondary: '#64748B',
    },
  },
  typography: {
    fontFamily: '"Inter", "Segoe UI", system-ui, sans-serif',
    h4: { fontWeight: 700 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          borderRadius: 8,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.06)',
          borderRadius: 12,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 500 },
      },
    },
  },
});

// ============================================
// PROTECTION DES ROUTES
// ============================================
const ProtectedRoute = ({ children, adminOnly = false }) => {
  const { user, userRole, loading } = useAuth();

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && userRole !== 'admin') return <Navigate to="/dashboard" replace />;

  return children;
};

// ============================================
// APP PRINCIPALE
// ============================================
const AppRoutes = () => {
  const { user } = useAuth();

  return (
    <Routes>
      {/* Page de connexion */}
      <Route
        path="/login"
        element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />

      {/* Routes protégées avec layout */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="factures" element={<FacturesPage />} />
        <Route path="factures/nouvelle" element={<NouvelleFacturePage />} />
        <Route path="factures/modifier/:id" element={<NouvelleFacturePage />} />
        <Route path="clients" element={<ClientsPage />} />
        <Route path="ai-assistant" element={<ChatAIPage />} />

        {/* Routes admin uniquement */}
        <Route
          path="articles"
          element={
            <ProtectedRoute adminOnly>
              <ArticlesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="parametres"
          element={
            <ProtectedRoute adminOnly>
              <ParametresPage />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* 404 */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

const App = () => (
  <AuthProvider>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ThemeProvider>
  </AuthProvider>
);

export default App;
