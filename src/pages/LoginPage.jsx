// ============================================
// src/pages/LoginPage.jsx
// Page de connexion avec authentification Firebase
// ============================================
import React, { useState } from 'react';
import {
  Box, Card, CardContent, TextField, Button, Typography,
  Alert, InputAdornment, IconButton, Divider, Chip
} from '@mui/material';
import { Email, Lock, Visibility, VisibilityOff, Receipt } from '@mui/icons-material';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useAuth } from '../hooks/useAuth';

// Comptes de démo pour les tests
const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@demo.ma', password: 'demo1234', color: 'primary' },
  { label: 'Comptable', email: 'user@demo.ma', password: 'demo1234', color: 'inherit' },
];

const LoginPage = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const { login } = useAuth();

  const formik = useFormik({
    initialValues: { email: '', password: '' },
    validationSchema: Yup.object({
      email: Yup.string().email('Email invalide').required('Email requis'),
      password: Yup.string().min(6, 'Minimum 6 caractères').required('Mot de passe requis'),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setLoginError('');
      try {
        await login(values.email, values.password);
        // La redirection est gérée par App.js (ProtectedRoute)
      } catch (err) {
        setLoginError('Email ou mot de passe incorrect.');
      } finally {
        setSubmitting(false);
      }
    },
  });

  const loginDemo = (account) => {
    formik.setValues({ email: account.email, password: account.password });
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        background: 'linear-gradient(135deg, #EFF6FF 0%, #F8FAFC 50%, #ECFDF5 100%)',
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 400, px: 2 }}>
        {/* Logo */}
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Box
            sx={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: 64, height: 64, borderRadius: 3,
              bgcolor: 'primary.main', mb: 2, boxShadow: '0 8px 24px rgba(37,99,235,0.3)',
            }}
          >
            <Receipt sx={{ color: 'white', fontSize: 32 }} />
          </Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            FactureAI
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Connectez-vous à votre espace de gestion
          </Typography>
        </Box>

        {/* Formulaire de connexion */}
        <Card>
          <CardContent sx={{ p: 3 }}>
            {loginError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {loginError}
              </Alert>
            )}

            <form onSubmit={formik.handleSubmit}>
              <TextField
                fullWidth
                id="email"
                name="email"
                label="Adresse email"
                type="email"
                value={formik.values.email}
                onChange={formik.handleChange}
                error={formik.touched.email && Boolean(formik.errors.email)}
                helperText={formik.touched.email && formik.errors.email}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Email color="action" fontSize="small" />
                    </InputAdornment>
                  ),
                }}
                sx={{ mb: 2 }}
              />

              <TextField
                fullWidth
                id="password"
                name="password"
                label="Mot de passe"
                type={showPassword ? 'text' : 'password'}
                value={formik.values.password}
                onChange={formik.handleChange}
                error={formik.touched.password && Boolean(formik.errors.password)}
                helperText={formik.touched.password && formik.errors.password}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Lock color="action" fontSize="small" />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small">
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                sx={{ mb: 3 }}
              />

              <Button
                type="submit"
                variant="contained"
                fullWidth
                size="large"
                disabled={formik.isSubmitting}
                sx={{ py: 1.5, fontSize: 15, fontWeight: 600 }}
              >
                {formik.isSubmitting ? 'Connexion...' : 'Se connecter'}
              </Button>
            </form>

            {/* Comptes démo */}
            <Divider sx={{ my: 2.5 }}>
              <Typography variant="caption" color="text.secondary">
                Comptes de démonstration
              </Typography>
            </Divider>

            <Box sx={{ display: 'flex', gap: 1 }}>
              {DEMO_ACCOUNTS.map((acc) => (
                <Button
                  key={acc.email}
                  variant="outlined"
                  size="small"
                  color={acc.color}
                  fullWidth
                  onClick={() => loginDemo(acc)}
                  sx={{ fontSize: 12 }}
                >
                  {acc.label}
                </Button>
              ))}
            </Box>
          </CardContent>
        </Card>

        <Typography variant="caption" color="text.secondary" align="center" display="block" sx={{ mt: 2 }}>
          FactureAI — Gestion de facturation intelligente
        </Typography>
      </Box>
    </Box>
  );
};

export default LoginPage;
