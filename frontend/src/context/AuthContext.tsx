import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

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
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);

  const applySession = useCallback(
    (auth: AuthResponse) => {
      if (
        activeUserIdRef.current !== null &&
        activeUserIdRef.current !== auth.user.id
      ) {
        queryClient.clear();
      }
      activeUserIdRef.current = auth.user.id;
      setMemoryAccessToken(auth.access_token);
      setAccessToken(auth.access_token);
      setUser(auth.user);
      setRestoreError(null);
    },
    [queryClient],
  );

  const clearSession = useCallback(() => {
    activeUserIdRef.current = null;
    queryClient.clear();
    setMemoryAccessToken(null);
    setAccessToken(null);
    setUser(null);
  }, [queryClient]);

  const handleSessionExpired = useCallback(() => {
    clearSession();
    navigate("/login", { replace: true, state: null });
  }, [clearSession, navigate]);

  useEffect(() => {
    registerSessionHandlers({
      onRefreshed: applySession,
      onExpired: handleSessionExpired,
    });
  }, [applySession, handleSessionExpired]);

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
      queryClient.clear();
      applySession(auth);
    },
    [applySession, queryClient],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const auth = await registerApi(input);
      queryClient.clear();
      applySession(auth);
    },
    [applySession, queryClient],
  );

  const loginWithGoogle = useCallback(
    async (credential: string) => {
      const auth = await googleLoginApi(credential);
      queryClient.clear();
      applySession(auth);
    },
    [applySession, queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await logoutApi();
    } finally {
      await queryClient.cancelQueries();
      clearSession();
      setRestoreError(null);
      navigate("/login", { replace: true, state: null });
    }
  }, [clearSession, navigate, queryClient]);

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
