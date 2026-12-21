import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1',
  timeout: 25000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('wedora_token');
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && !url.startsWith('/auth/')) {
      localStorage.removeItem('wedora_token');
      localStorage.removeItem('wedora_user');
      window.dispatchEvent(new Event('wedora:unauthorized'));
    }
    return Promise.reject(error);
  }
);

const inFlightGets = new Map();
const rawGet = api.get.bind(api);

api.get = (url, config = {}) => {
  const token = localStorage.getItem('wedora_token') || '';
  const key = `${token}::${url}::${JSON.stringify(config?.params || {})}`;
  if (inFlightGets.has(key)) {
    return inFlightGets.get(key);
  }
  const req = rawGet(url, config).finally(() => {
    inFlightGets.delete(key);
  });
  inFlightGets.set(key, req);
  return req;
};

export default api;
