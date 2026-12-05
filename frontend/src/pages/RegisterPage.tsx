import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { GoogleAuthButton } from "../components/GoogleAuthButton";
import { PasswordInput } from "../components/PasswordInput";
import { useAuth } from "../context/AuthContext";

export function RegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const cleanedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (cleanedName.length < 2 || cleanedName.length > 120) {
      setErrorMessage("Escribe tu nombre (entre 2 y 120 caracteres).");
      return;
    }
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setErrorMessage("Introduce un correo electrónico válido.");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setErrorMessage("La contraseña debe tener entre 8 y 128 caracteres.");
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setErrorMessage(
        "La contraseña debe incluir al menos una letra y un número.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        full_name: cleanedName,
        email: normalizedEmail,
        password,
      });
      navigate("/", { replace: true });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo crear la cuenta.",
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
          : "No se pudo completar el registro con Google.",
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
            Abre tu garaje digital en menos de un minuto.
          </h1>
          <p className="mt-4 max-w-md text-base text-slate-300">
            Guarda el historial de cada moto, prepara tus próximas revisiones y
            ten siempre a mano las referencias de tus recambios.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          Tus datos quedan vinculados únicamente a tu cuenta.
        </p>
      </section>

      <main className="flex min-h-dvh items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-semibold tracking-wider text-sky-600 uppercase lg:hidden">
              Moto Garage
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Crear cuenta
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Regístrate con tu correo o entra directamente con Google.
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
                htmlFor="register-name"
                className="block text-sm font-medium text-slate-700"
              >
                Nombre
              </label>
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Tu nombre"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div>
              <label
                htmlFor="register-email"
                className="block text-sm font-medium text-slate-700"
              >
                Correo electrónico
              </label>
              <input
                id="register-email"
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
                htmlFor="register-password"
                className="block text-sm font-medium text-slate-700"
              >
                Contraseña
              </label>
              <PasswordInput
                id="register-password"
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres, letra y número"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
            >
              {isSubmitting ? "Creando cuenta..." : "Crear cuenta"}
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
            ¿Ya tienes cuenta?{" "}
            <Link
              to="/login"
              className="font-semibold text-sky-700 hover:underline"
            >
              Entrar aquí
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
