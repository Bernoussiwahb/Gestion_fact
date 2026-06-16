// ============================================
// src/components/layout/MainLayout.jsx
// Layout principal avec sidebar de navigation
// ============================================
import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  AppBar, Toolbar, Typography, IconButton, Avatar, Chip, Divider, Tooltip,
  Badge, Menu, MenuItem
} from '@mui/material';
import {
  Dashboard, Receipt, People, Inventory, Settings, SmartToy,
  Menu as MenuIcon, ChevronLeft, Logout, Notifications, Person
} from '@mui/icons-material';
import { useAuth } from '../../hooks/useAuth';

const DRAWER_WIDTH = 240;
const DRAWER_MINI = 64;

// Éléments de navigation
const navItems = [
  { label: 'Tableau de bord', icon: <Dashboard />, path: '/dashboard', roles: ['admin', 'user'] },
  { label: 'Factures', icon: <Receipt />, path: '/factures', roles: ['admin', 'user'] },
  { label: 'Clients', icon: <People />, path: '/clients', roles: ['admin', 'user'] },
  { label: 'Assistant IA', icon: <SmartToy />, path: '/ai-assistant', roles: ['admin', 'user'], badge: 'IA' },
  { divider: true },
  { label: 'Articles', icon: <Inventory />, path: '/articles', roles: ['admin'] },
  { label: 'Paramètres', icon: <Settings />, path: '/parametres', roles: ['admin'] },
];

const MainLayout = () => {
  const [open, setOpen] = useState(true);
  const [anchorEl, setAnchorEl] = useState(null);
  const { user, userRole, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname.startsWith(path);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* ---- SIDEBAR ---- */}
      <Drawer
        variant="permanent"
        sx={{
          width: open ? DRAWER_WIDTH : DRAWER_MINI,
          flexShrink: 0,
          transition: 'width 0.2s ease',
          '& .MuiDrawer-paper': {
            width: open ? DRAWER_WIDTH : DRAWER_MINI,
            overflow: 'hidden',
            transition: 'width 0.2s ease',
            borderRight: '1px solid',
            borderColor: 'divider',
            bgcolor: 'white',
          },
        }}
      >
        {/* Logo / En-tête sidebar */}
        <Box sx={{ display: 'flex', alignItems: 'center', p: 2, minHeight: 64 }}>
          <Box
            sx={{
              width: 36, height: 36, borderRadius: 2,
              bgcolor: 'primary.main', display: 'flex',
              alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}
          >
            <Receipt sx={{ color: 'white', fontSize: 20 }} />
          </Box>
          {open && (
            <Box sx={{ ml: 1.5, overflow: 'hidden' }}>
              <Typography variant="subtitle1" fontWeight={700} noWrap>
                FactureAI
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap>
                Gestion de facturation
              </Typography>
            </Box>
          )}
        </Box>

        <Divider />

        {/* Navigation */}
        <List sx={{ px: 1, py: 1, flex: 1 }}>
          {navItems.map((item, index) => {
            if (item.divider) return <Divider key={index} sx={{ my: 1 }} />;
            if (!item.roles.includes(userRole)) return null;

            const active = isActive(item.path);
            return (
              <Tooltip key={item.path} title={open ? '' : item.label} placement="right">
                <ListItem disablePadding sx={{ mb: 0.5 }}>
                  <ListItemButton
                    onClick={() => navigate(item.path)}
                    sx={{
                      borderRadius: 2,
                      minHeight: 44,
                      bgcolor: active ? 'primary.main' : 'transparent',
                      color: active ? 'white' : 'text.secondary',
                      '&:hover': {
                        bgcolor: active ? 'primary.dark' : 'action.hover',
                      },
                      justifyContent: open ? 'flex-start' : 'center',
                      px: open ? 1.5 : 1,
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: open ? 36 : 0,
                        color: 'inherit',
                        justifyContent: 'center',
                      }}
                    >
                      {item.badge ? (
                        <Badge
                          badgeContent={item.badge}
                          color="secondary"
                          sx={{ '& .MuiBadge-badge': { fontSize: 9, height: 16, minWidth: 16 } }}
                        >
                          {item.icon}
                        </Badge>
                      ) : item.icon}
                    </ListItemIcon>
                    {open && (
                      <ListItemText
                        primary={item.label}
                        primaryTypographyProps={{ fontSize: 14, fontWeight: active ? 600 : 400 }}
                      />
                    )}
                  </ListItemButton>
                </ListItem>
              </Tooltip>
            );
          })}
        </List>

        {/* Profil utilisateur */}
        <Divider />
        <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.light', fontSize: 14 }}>
            {user?.email?.[0]?.toUpperCase()}
          </Avatar>
          {open && (
            <Box sx={{ flex: 1, overflow: 'hidden' }}>
              <Typography variant="caption" fontWeight={600} noWrap display="block">
                {user?.email}
              </Typography>
              <Chip
                label={userRole}
                size="small"
                color={userRole === 'admin' ? 'primary' : 'default'}
                sx={{ height: 16, fontSize: 10 }}
              />
            </Box>
          )}
          {open && (
            <Tooltip title="Déconnexion">
              <IconButton size="small" onClick={handleLogout} color="error">
                <Logout fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Drawer>

      {/* ---- CONTENU PRINCIPAL ---- */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* AppBar */}
        <AppBar
          position="static"
          elevation={0}
          sx={{
            bgcolor: 'white',
            borderBottom: '1px solid',
            borderColor: 'divider',
            color: 'text.primary',
          }}
        >
          <Toolbar variant="dense" sx={{ minHeight: 56 }}>
            <IconButton
              onClick={() => setOpen(!open)}
              size="small"
              sx={{ mr: 2, color: 'text.secondary' }}
            >
              {open ? <ChevronLeft /> : <MenuIcon />}
            </IconButton>

            {/* Titre de la page courante */}
            <Typography variant="h6" fontWeight={600} sx={{ flex: 1 }}>
              {navItems.find((n) => n.path && isActive(n.path))?.label || 'FactureAI'}
            </Typography>

            {/* Notifications */}
            <Tooltip title="Notifications">
              <IconButton size="small" sx={{ mr: 1, color: 'text.secondary' }}>
                <Badge badgeContent={3} color="error">
                  <Notifications fontSize="small" />
                </Badge>
              </IconButton>
            </Tooltip>

            {/* Avatar */}
            <IconButton size="small" onClick={(e) => setAnchorEl(e.currentTarget)}>
              <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 14 }}>
                {user?.email?.[0]?.toUpperCase()}
              </Avatar>
            </IconButton>

            {/* Menu profil */}
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              transformOrigin={{ horizontal: 'right', vertical: 'top' }}
              anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
              <MenuItem disabled>
                <Typography variant="body2" color="text.secondary">
                  {user?.email}
                </Typography>
              </MenuItem>
              <Divider />
              <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
                <Logout fontSize="small" sx={{ mr: 1 }} />
                Déconnexion
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>

        {/* Contenu des pages */}
        <Box sx={{ flex: 1, overflow: 'auto', p: 3 }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
};

export default MainLayout;
