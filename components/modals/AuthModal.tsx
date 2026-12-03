"use client";

import { useStore } from "@/store/useStore";

export function AuthModal({ mode }: { mode: "login" | "signup" }) {
  const login = useStore((s) => s.login);
  const signup = useStore((s) => s.signup);
  const openModal = useStore((s) => s.openModal);
  const isSignup = mode === "signup";

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    if (isSignup) signup(email, String(data.get("name") ?? ""), password);
    else login(email, password);
  }

  return (
    <>
      <p className="eyebrow">WELCOME TO EMMORI</p>
      <h2>{isSignup ? "Crea tu cuenta." : "Qué gusto verte."}</h2>
      <p>
        {isSignup
          ? "Regístrate para consultar tus pedidos y guardar tus datos."
          : "Inicia sesión para consultar tu cuenta y tus pedidos."}
      </p>
      <form onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="auth-email">Correo electrónico</label>
          <input
            id="auth-email"
            name="email"
            type="email"
            required
            placeholder="tu@correo.com"
            autoComplete="email"
          />
        </div>
        {isSignup && (
          <div className="field">
            <label htmlFor="auth-name">Nombre completo</label>
            <input
              id="auth-name"
              name="name"
              required
              placeholder="Tu nombre"
              autoComplete="name"
            />
          </div>
        )}
        <div className="field">
          <label htmlFor="auth-password">Contraseña</label>
          <input
            id="auth-password"
            name="password"
            type="password"
            minLength={6}
            required
            placeholder="Mínimo 6 caracteres"
            autoComplete={isSignup ? "new-password" : "current-password"}
          />
        </div>
        <button className="button dark full" type="submit">
          {isSignup ? "Crear cuenta" : "Iniciar sesión"}
        </button>
      </form>
      <p className="form-note">
        Versión de demostración académica: las cuentas se guardan únicamente en
        este navegador. No uses una contraseña personal.
      </p>
      <p className="switch-auth">
        {isSignup ? "¿Ya tienes cuenta?" : "¿Aún no tienes cuenta?"}{" "}
        <button
          className="link-button"
          onClick={() =>
            openModal({
              kind: "auth",
              mode: isSignup ? "login" : "signup",
            })
          }
        >
          {isSignup ? "Inicia sesión" : "Regístrate"}
        </button>
      </p>
    </>
  );
}
