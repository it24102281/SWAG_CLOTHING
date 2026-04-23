import React, { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';

// Create context
const AuthContext = createContext();

// Create a single axios instance with baseURL
const api = axios.create({
  baseURL: 'http://localhost:5001/api',
  timeout: 30000
});

// Add token to all requests if exists
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Load user if token exists (on page refresh)
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      api.get('/auth/me')
        .then(res => setUser(res.data))
        .catch(() => {
          localStorage.removeItem('token');
          setUser(null);
        })
        .finally(() => {
          setAuthLoading(false);
        });
    } else {
      setAuthLoading(false);
    }
  }, []);

  // Login
  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    console.log("Login response:", res.data);
    if (res.data && res.data.data && res.data.data.token && res.data.data.user) {
      localStorage.setItem('token', res.data.data.token);
      setUser(res.data.data.user);
      return res.data.data;
    } else {
      throw new Error('Invalid response format from server');
    }
  };

  // Register
  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    console.log("Register response:", res.data);
    if (res.data && res.data.data && res.data.data.token && res.data.data.user) {
      localStorage.setItem('token', res.data.data.token);
      setUser(res.data.data.user);
      return res.data.data;
    } else {
      throw new Error('Invalid response format from server');
    }
  };

  // Logout
  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, authLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Hook to use in components
export const useAuth = () => useContext(AuthContext);

// Export the configured axios instance for use in other parts of the app
export { api as axiosInstance };
