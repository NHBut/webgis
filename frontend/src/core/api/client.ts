import axios from 'axios';

export const api = axios.create({
  baseURL: '/api/v1',
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('geotwin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !window.location.pathname.includes('/auth/login')) {
      localStorage.removeItem('geotwin_token');
      localStorage.removeItem('geotwin_user');
      window.location.href = '/vi/auth/login';
    }
    return Promise.reject(err);
  },
);
