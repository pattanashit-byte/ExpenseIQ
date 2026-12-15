import { createContext, useContext, useEffect, useState } from 'react';
import {
  registerUser,
  loginUser,
  verifyLoginOtp,
  fetchCurrentUser,
} from '../services/authService';

const AuthContext = createContext(null);

const TOKEN_KEY = 'expenseiq_token';
const USER_KEY = 'expenseiq_user';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [authLoading, setAuthLoading] = useState(
    Boolean(localStorage.getItem(TOKEN_KEY))
  );

  useEffect(() => {
    const verifySession = async () => {
      const savedToken = localStorage.getItem(TOKEN_KEY);
      if (!savedToken) {
        setAuthLoading(false);
        return;
      }

      try {
        const freshUser = await fetchCurrentUser();
        setUser(freshUser);
        setToken(savedToken);
        localStorage.setItem(USER_KEY, JSON.stringify(freshUser));
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        setUser(null);
        setToken(null);
      } finally {
        setAuthLoading(false);
      }
    };

    verifySession();
  }, []);

  const persistSession = (sessionData) => {
    localStorage.setItem(TOKEN_KEY, sessionData.token);
    localStorage.setItem(USER_KEY, JSON.stringify(sessionData.user));
    setToken(sessionData.token);
    setUser(sessionData.user);
  };

  const updateUserSession = (updatedUser, newToken = null) => {
    if (updatedUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
      setUser(updatedUser);
    }
    if (newToken) {
      localStorage.setItem(TOKEN_KEY, newToken);
      setToken(newToken);
    }
  };

  const register = async (payload) => {
    const data = await registerUser(payload);
    persistSession(data);
    return data.user;
  };

  const login = async (payload) => {
    const data = await loginUser(payload);
    persistSession(data);
    return data.user;
  };

  const loginWithOtp = async (payload) => {
    const data = await verifyLoginOtp(payload);
    persistSession(data);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        authLoading,
        isAuthenticated: Boolean(user && token),
        register,
        login,
        loginWithOtp,
        updateUserSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
