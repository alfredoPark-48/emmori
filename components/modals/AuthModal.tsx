"use client";

import { useState } from "react";
import { useStore } from "@/store/useStore";

export function AuthModal({ mode }: { mode: "login" | "signup" }) {
  const login = useStore((s) => s.login);
  const signup = useStore((s) => s.signup);
  const openModal = useStore((s) => s.openModal);
  const isSignup = mode === "signup";

  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    setBusy(true);
    try {
      if (isSignup) await signup(email, String(data.get("name") ?? ""), password);
      else await login(email, password);
    } finally {
      setBusy(false);
    }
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
            minLength={8}
            required
            placeholder="Mínimo 8 caracteres"
            autoComplete={isSignup ? "new-password" : "current-password"}
          />
        </div>
        <button className="button dark full" type="submit" disabled={busy}>
          {busy ? "Un momento…" : isSignup ? "Crear cuenta" : "Iniciar sesión"}
        </button>
      </form>
      <p className="form-note">
        Versión de demostración académica. Tu contraseña se guarda cifrada,
        pero aun así no uses una contraseña personal.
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
