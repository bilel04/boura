import axios from "axios";

const apiClient = axios.create({
  baseURL: process.env.API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

// Request interceptor
apiClient.interceptors.request.use(
  (config) => config,
  (error) => Promise.reject(error)
);

// Response interceptor
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Rediriger vers login si unauthorized
      if (globalThis.window !== undefined) {
        globalThis.window.location.href = "/login";
      }
    }   
    return Promise.reject(error);
  }
);

export { apiClient };