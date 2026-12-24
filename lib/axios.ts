
import axios from "axios";

const api = axios.create({
  baseURL:
    process.env.NEXT_PUBLIC_API_URL ||
   "http://localhost:5000/api/v1",
    // "https://courseapp-w2ri.onrender.com/api/v1",
    

  headers: {
    "Content-Type": "application/json",
  },

  timeout: 15000,
});

// ========================================
// REQUEST INTERCEPTOR
// Automatically attach JWT token
// ========================================

api.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token =
        localStorage.getItem("courseflow-token") ||
        sessionStorage.getItem("courseflow-token");

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// ========================================
// RESPONSE INTERCEPTOR
// Handle expired authentication
// ========================================

api.interceptors.response.use(
  (response) => response,

  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || "";

      const isAuthRequest =
        requestUrl.includes("/auth/login") ||
        requestUrl.includes("/auth/register") ||
        requestUrl.includes("/companies/companylogin");

      if (!isAuthRequest && typeof window !== "undefined") {
        localStorage.removeItem("courseflow-token");
        localStorage.removeItem("courseflow-user");
        localStorage.removeItem("courseflow-company");

        sessionStorage.removeItem("courseflow-token");
        sessionStorage.removeItem("courseflow-user");
        sessionStorage.removeItem("courseflow-company");

        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;
