import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { GoogleAuthButton } from "../components/GoogleAuthButton";
import { PasswordInput } from "../components/PasswordInput";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setErrorMessage("Introduce un correo electrónico válido.");
      return;
    }
    if (!password) {
      setErrorMessage("Introduce tu contraseña.");
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: normalizedEmail, password });
      navigate("/", { replace: true });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo iniciar sesión.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await loginWithGoogle(credential);
      navigate("/", { replace: true });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo iniciar sesión con Google.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 lg:grid lg:grid-cols-2">
      <section className="hidden bg-slate-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-sky-400 uppercase">
            Moto Garage
          </p>
          <h1 className="mt-4 max-w-md text-4xl font-bold tracking-tight">
            Todo el mantenimiento de tus motos en un solo sitio.
          </h1>
          <p className="mt-4 max-w-md text-base text-slate-300">
            Lleva el control real de kilómetros, horas de uso, revisiones y
            manuales técnicos desde el móvil o el ordenador.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          Acceso privado mediante sesión segura.
        </p>
      </section>

      <main className="flex min-h-dvh items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-semibold tracking-wider text-sky-600 uppercase lg:hidden">
              Moto Garage
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Entrar a tu garaje
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Usa tu correo y contraseña o accede con Google.
            </p>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {errorMessage}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-medium text-slate-700"
              >
                Correo electrónico
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700"
              >
                Contraseña
              </label>
              <PasswordInput
                id="login-password"
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
                placeholder="Tu contraseña"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
            >
              {isSubmitting ? "Entrando..." : "Entrar"}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium text-slate-400">o</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <GoogleAuthButton
            onCredential={handleGoogleCredential}
            onError={(msg) => setErrorMessage(msg)}
            disabled={isSubmitting}
          />

          <p className="mt-6 text-center text-sm text-slate-600">
            ¿Todavía no tienes cuenta?{" "}
            <Link
              to="/register"
              className="font-semibold text-sky-700 hover:underline"
            >
              Crear cuenta
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
