import axios from 'axios';
import { store } from '../store';
import { setBillingStatus } from '../store/authSlice';

const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data;

    if (status === 401) {
      localStorage.clear();
      window.location.href = '/login';
    } else if (status === 402 || (status === 403 && data?.error === 'TENANT_SUSPENDED')) {
      const nextStatus = data?.billingStatus || (status === 403 ? 'SUSPENDED' : 'EXPIRED');
      store.dispatch(setBillingStatus(nextStatus));
    }
    return Promise.reject(error);
  }
);

export default api;
