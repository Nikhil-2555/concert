import axios from 'axios';
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});
export const auth = async () => {
  const { data } = await api.post('/auth/demo');
  api.defaults.headers.common.Authorization = `Bearer ${data.token}`;
  return data.user;
};
