"use client";

import { useState } from "react";
import { useStore } from "@/store/useStore";

/**
 * The account card.
 *
 * The current password is asked for only when it is actually needed, which
 * is when the address or the password itself changes: either one would be
 * enough to take the account over. Editing a name or a telephone asks for
 * nothing.
 */
export function AccountModal() {
  const user = useStore((s) => s.user);
  const logout = useStore((s) => s.logout);
  const openModal = useStore((s) => s.openModal);
  const updateProfile = useStore((s) => s.updateProfile);

  const [form, setForm] = useState(() => ({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    phone: user?.phone ?? "",
    email: user?.email ?? "",
    currentPassword: "",
    newPassword: "",
  }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const edit =
    (field: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      setForm((previous) => ({ ...previous, [field]: value }));
      setError(null);
    };

  const emailChanged = form.email.trim().toLowerCase() !== user.email;
  const changingPassword = form.newPassword.length > 0;
  const needsCurrentPassword = emailChanged || changingPassword;

  const changed =
    needsCurrentPassword ||
    form.firstName.trim() !== user.firstName ||
    form.lastName.trim() !== user.lastName ||
    form.phone.replace(/\D/g, "") !== user.phone;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const message = await updateProfile({
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone,
        email: form.email,
        currentPassword: form.currentPassword || undefined,
        newPassword: form.newPassword || undefined,
      });
      if (message) {
        setError(message);
        return;
      }
      // Saved: never leave either password sitting in the form.
      setForm((previous) => ({
        ...previous,
        currentPassword: "",
        newPassword: "",
      }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="eyebrow">MY ACCOUNT</p>
      <h2>Hola, {user.name}.</h2>
      <p>Actualiza tus datos cuando lo necesites.</p>

      <form onSubmit={onSubmit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="ac-first">Nombre</label>
            <input
              id="ac-first"
              value={form.firstName}
              onChange={edit("firstName")}
              autoComplete="given-name"
              maxLength={60}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="ac-last">Apellido</label>
            <input
              id="ac-last"
              value={form.lastName}
              onChange={edit("lastName")}
              autoComplete="family-name"
              maxLength={60}
            />
          </div>
          <div className="field">
            <label htmlFor="ac-phone">Teléfono</label>
            <input
              id="ac-phone"
              type="tel"
              inputMode="tel"
              value={form.phone}
              onChange={edit("phone")}
              autoComplete="tel"
              placeholder="55 1234 5678"
            />
          </div>
          <div className="field">
            <label htmlFor="ac-email">Correo electrónico</label>
            <input
              id="ac-email"
              type="email"
              value={form.email}
              onChange={edit("email")}
              // username, not email: it is what a password manager looks for
              // to tie the password fields below to an account, and without
              // it the browser will not offer to update a saved password.
              autoComplete="username"
              maxLength={120}
              required
            />
          </div>

          <div className="field full-field">
            <label htmlFor="ac-new-password">Nueva contraseña</label>
            <input
              id="ac-new-password"
              type="password"
              value={form.newPassword}
              onChange={edit("newPassword")}
              autoComplete="new-password"
              placeholder="Déjalo vacío para conservar la actual"
              aria-describedby="ac-new-password-note"
            />
            <p className="form-note" id="ac-new-password-note">
              Al cambiarla se cerrará la sesión en los demás dispositivos.
            </p>
          </div>

          {needsCurrentPassword && (
            <div className="field full-field">
              <label htmlFor="ac-current-password">Contraseña actual</label>
              <input
                id="ac-current-password"
                type="password"
                value={form.currentPassword}
                onChange={edit("currentPassword")}
                autoComplete="current-password"
                aria-describedby="ac-current-password-note"
                required
              />
              <p className="form-note" id="ac-current-password-note">
                La pedimos para confirmar que eres tú al cambiar el correo o la
                contraseña.
              </p>
            </div>
          )}
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button
          className="button dark full"
          type="submit"
          disabled={busy || !changed}
        >
          {busy ? "Guardando…" : "Guardar cambios"}
        </button>
      </form>

      <button
        className="button full account-action"
        onClick={() => openModal({ kind: "orders" })}
      >
        Consultar mis pedidos
      </button>
      <button className="button full account-action" onClick={logout}>
        Cerrar sesión
      </button>
    </>
  );
}
