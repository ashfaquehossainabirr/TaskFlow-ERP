import axios from 'axios';
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('taskflow_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.startsWith('/auth/login')) {
      localStorage.removeItem('taskflow_token');
      localStorage.removeItem('taskflow_user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    // File downloads ask for a Blob, so their error message arrives as a Blob too.
    if (error.response?.data instanceof Blob && error.response.data.type.includes('json')) {
      return error.response.data
        .text()
        .then((text) => {
          error.response.data = JSON.parse(text);
        })
        .catch(() => {})
        .then(() => Promise.reject(error));
    }
    return Promise.reject(error);
  }
);
export default api;
