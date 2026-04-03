import axios from 'axios';

// Configuration API
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

// Create axios instance
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor (pour ajouter token si auth plus tard)
apiClient.interceptors.request.use(
  (config) => {
    // TODO: Ajouter token JWT quand auth sera implémentée
    // const token = localStorage.getItem('access_token');
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor (pour gérer erreurs globalement)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Log l'erreur
    console.error('API Error:', error.response?.data || error.message);
    
    // Gérer les erreurs spécifiques
    if (error.response?.status === 401) {
      // TODO: Rediriger vers login quand auth sera implémentée
      console.warn('Unauthorized - 401');
    }
    
    if (error.response?.status === 500) {
      console.error('Server Error - 500');
    }
    
    return Promise.reject(error);
  }
);

export default apiClient;