import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  ApiError,
  googleLoginApi,
  loginApi,
  logoutApi,
  refreshApi,
  registerApi,
  registerSessionHandlers,
  setMemoryAccessToken,
} from "../lib/api";
import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
  User,
} from "../types/auth";

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  restoreError: string | null;
  retryRestoreSession: () => Promise<void>;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const applySession = useCallback((auth: AuthResponse) => {
    setMemoryAccessToken(auth.access_token);
    setAccessToken(auth.access_token);
    setUser(auth.user);
    setRestoreError(null);
  }, []);

  const clearSession = useCallback(() => {
    setMemoryAccessToken(null);
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerSessionHandlers({
      onRefreshed: applySession,
      onExpired: clearSession,
    });
  }, [applySession, clearSession]);

  const restoreSession = useCallback(async () => {
    setIsInitializing(true);
    try {
      const auth = await refreshApi();
      applySession(auth);
    } catch (err) {
      if (err instanceof ApiError && err.isAuthError) {
        clearSession();
        setRestoreError(null);
      } else {
        setRestoreError(
          err instanceof Error
            ? err.message
            : "No se pudo conectar con el servidor.",
        );
      }
    } finally {
      setIsInitializing(false);
    }
  }, [applySession, clearSession]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  const login = useCallback(
    async (input: LoginInput) => {
      const auth = await loginApi(input);
      applySession(auth);
    },
    [applySession],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const auth = await registerApi(input);
      applySession(auth);
    },
    [applySession],
  );

  const loginWithGoogle = useCallback(
    async (credential: string) => {
      const auth = await googleLoginApi(credential);
      applySession(auth);
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await logoutApi();
    } finally {
      clearSession();
      setRestoreError(null);
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      isAuthenticated: Boolean(user && accessToken),
      isInitializing,
      restoreError,
      retryRestoreSession: restoreSession,
      login,
      register,
      loginWithGoogle,
      logout,
    }),
    [
      user,
      accessToken,
      isInitializing,
      restoreError,
      restoreSession,
      login,
      register,
      loginWithGoogle,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de AuthProvider.");
  }
  return context;
}
