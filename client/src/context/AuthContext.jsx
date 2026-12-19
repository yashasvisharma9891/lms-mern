import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axiosInstance from '../api/axiosInstance';

const AuthContext = createContext(null);

// Safely read cached user object from localStorage without crashing on corrupt JSON
const getStoredUser = () => {
  try {
    const raw = localStorage.getItem('lms_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem('lms_user');
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('lms_token'));
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('lms_token')));
  const [sessionNotice, setSessionNotice] = useState('');

  // Clears auth state and localStorage in one place
  const clearSession = useCallback(() => {
    localStorage.removeItem('lms_token');
    localStorage.removeItem('lms_user');
    setToken(null);
    setUser(null);
  }, []);

  // 1. On app startup/refresh, verify stored JWT against GET /api/auth/me
  useEffect(() => {
    const verifySession = async () => {
      const savedToken = localStorage.getItem('lms_token');
      if (!savedToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await axiosInstance.get('/auth/me');
        const operator = res.data?.data?.user;
        if (operator) {
          setUser(operator);
          localStorage.setItem('lms_user', JSON.stringify(operator));
        } else {
          clearSession();
        }
      } catch {
        // Token is invalid or expired; Axios interceptor or clearSession handles cleanup
        clearSession();
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, [clearSession]);

  // 2. Listen for global 401 unauthorized events fired by axiosInstance.js
  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
      setSessionNotice('Your session expired or became invalid. Please log in again.');
    };

    window.addEventListener('lms:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('lms:unauthorized', handleUnauthorized);
    };
  }, [clearSession]);

  // 3. Login operator via POST /api/auth/login
  const login = async (username, password) => {
    const res = await axiosInstance.post('/auth/login', {
      username: username.trim(),
      password,
    });

    const { token: newToken, user: loggedInUser } = res.data.data;

    localStorage.setItem('lms_token', newToken);
    localStorage.setItem('lms_user', JSON.stringify(loggedInUser));
    setToken(newToken);
    setUser(loggedInUser);
    setSessionNotice('');

    return loggedInUser;
  };

  // 4. Logout operator cleanly (calls backend endpoint + clears local session)
  const logout = async () => {
    try {
      if (localStorage.getItem('lms_token')) {
        await axiosInstance.post('/auth/logout');
      }
    } catch {
      // Even if the network fails or token already expired, still log out locally
    } finally {
      clearSession();
      setSessionNotice('');
    }
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(token && user),
    sessionNotice,
    clearSessionNotice: () => setSessionNotice(''),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook so any component can cleanly call: const { user, logout } = useAuth();
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
};