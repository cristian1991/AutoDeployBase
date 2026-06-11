import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for auth
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

// Generic API functions
export async function fetchAll<T>(endpoint: string): Promise<T[]> {
  const response = await api.get<{ items: T[] } | T[]>(endpoint);
  return Array.isArray(response.data) ? response.data : response.data.items;
}

export async function fetchOne<T>(endpoint: string, id: string): Promise<T> {
  const response = await api.get<T>(`${endpoint}/${id}`);
  return response.data;
}

export async function create<T>(endpoint: string, data: Partial<T>): Promise<T> {
  const response = await api.post<T>(endpoint, data);
  return response.data;
}

export async function update<T>(endpoint: string, id: string, data: Partial<T>): Promise<T> {
  const response = await api.put<T>(`${endpoint}/${id}`, data);
  return response.data;
}

export async function remove(endpoint: string, id: string): Promise<void> {
  await api.delete(`${endpoint}/${id}`);
}
