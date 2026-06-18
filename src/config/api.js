import axios from 'axios';


// const RAW_BASE_URL = import.meta.env.VITE_API_URL || 'https://api.prithviinnerwears.com';
const RAW_BASE_URL = import.meta.env.VITE_API_URL || 'http://192.168.1.61:5016/api';

export const BASE_URL = RAW_BASE_URL.replace(/\/api\/?$/, '').replace(/\/+$/, '');
const API_URL = `${BASE_URL}/api`;
export const API_BASE_URL = BASE_URL;

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor - add JWT token if present
api.interceptors.request.use(
  (config) => {
    const requestUrl = String(config.url || '');
    const isKitchenApiRequest = requestUrl.includes('/kitchen');
    const isKitchenPage = typeof window !== 'undefined' && window.location.pathname.startsWith('/kitchen');
    const isAuthLoginRequest = requestUrl.includes('/auth/login');

    // Avoid sending stale auth headers during login calls.
    if (isAuthLoginRequest) {
      delete config.headers.Authorization;
      return config;
    }

    const appToken = localStorage.getItem('appu_auth_token');
    const kitchenToken = localStorage.getItem('kitchenToken');

    // Kitchen context must prefer kitchen token; admin/app context prefers app token.
    const token = (isKitchenApiRequest || isKitchenPage)
      ? (kitchenToken || appToken)
      : (appToken || kitchenToken);

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || '';

      // On failed login, clear any stored credentials
      if (requestUrl.includes('/auth/login')) {
        try {
          localStorage.removeItem('appu_auth_user');
          localStorage.removeItem('appu_auth_token');
        } catch (e) {
          console.error('Error clearing auth storage:', e);
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;

