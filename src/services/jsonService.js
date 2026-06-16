// ============================================
// src/services/jsonService.js
// Service pour JSON Server (articles, catégories, paramètres)
// ============================================
import axios from 'axios';
import defaultData from '../data/db.json';

const BASE_URL = process.env.REACT_APP_JSON_SERVER_URL || 'http://localhost:3001';
const api = axios.create({ baseURL: BASE_URL, timeout: 5000 });

const withFallback = async (promise, fallback) => {
  try {
    return await promise;
  } catch (error) {
    console.warn('JSON Server indisponible, fallback local utilisé:', error.message);
    return fallback;
  }
};

const safeGet = async (url, fallback) =>
  withFallback(api.get(url).then((r) => r.data), fallback);

const safeAction = async (action, fallback) => {
  try {
    return await action();
  } catch (error) {
    console.warn('Action JSON Server indisponible:', error.message);
    return fallback;
  }
};

// ============================================
// ARTICLES
// ============================================
export const articlesService = {
  getAll: () => safeGet('/articles', defaultData.articles || []),
  getById: (id) => safeGet(`/articles/${id}`, null),
  create: (data) => safeAction(() => api.post('/articles', data).then((r) => r.data), null),
  update: (id, data) => safeAction(() => api.put(`/articles/${id}`, data).then((r) => r.data), null),
  delete: (id) => safeAction(() => api.delete(`/articles/${id}`).then((r) => r.data), null),
  getByCategorie: (categorieId) =>
    safeGet(`/articles?categorie_id=${categorieId}`, []).then((data) => data || []),
};

// ============================================
// CATÉGORIES
// ============================================
export const categoriesService = {
  getAll: () => safeGet('/categories', defaultData.categories || []),
  getById: (id) => safeGet(`/categories/${id}`, null),
  create: (data) => safeAction(() => api.post('/categories', data).then((r) => r.data), null),
  update: (id, data) => safeAction(() => api.put(`/categories/${id}`, data).then((r) => r.data), null),
  delete: (id) => safeAction(() => api.delete(`/categories/${id}`).then((r) => r.data), null),
};

// ============================================
// PARAMÈTRES
// ============================================
export const parametresService = {
  get: () => safeGet('/parametres', defaultData.parametres || {}),
  update: (data) => safeAction(() => api.put('/parametres', data).then((r) => r.data), null),
};

export default api;
