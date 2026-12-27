import { createContext, useCallback, useEffect, useState } from 'react';
import api, { TOKEN_STORAGE_KEY, UNAUTHORIZED_EVENT } from '../api/axios';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY) ? 'loading' : 'guest'
  );

  useEffect(() => {
    let cancelled = false;

    const validateSession = async () => {
      const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!storedToken) {
        if (!cancelled) {
          setToken(null);
          setUser(null);
          setStatus('guest');
        }
        return;
      }

      try {
        const { data } = await api.get('/auth/me');
        if (!cancelled) {
          setToken(storedToken);
          setUser(data.user);
          setStatus('authenticated');
        }
      } catch (error) {
        if (error?.response?.status === 401) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          if (!cancelled) {
            setToken(null);
            setUser(null);
            setStatus('guest');
          }
        } else if (!cancelled) {
          // Preserve the stored token on transient network or 5xx errors so refresh can recover.
          setToken(storedToken);
          setUser(null);
          setStatus('guest');
        }
      }
    };

    validateSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setStatus('authenticated');
  }, []);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post('/auth/login', { email, password });
      persistSession(data.token, data.user);
      return data;
    },
    [persistSession]
  );

  const register = useCallback(async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    return data;
  }, []);

  const verifyEmail = useCallback(
    async (email, otp) => {
      const { data } = await api.post('/auth/verify-email', { email, otp });
      persistSession(data.token, data.user);
      return data;
    },
    [persistSession]
  );

  const resendOtp = useCallback(async (email) => {
    const { data } = await api.post('/auth/resend-otp', { email });
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setStatus('guest');
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleUnauthorized = () => logout();
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [logout]);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        status,
        isAuthenticated: status === 'authenticated',
        isLoading: status === 'loading',
        login,
        register,
        verifyEmail,
        resendOtp,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
