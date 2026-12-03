"use client";

import { useStore } from "@/store/useStore";

export function AccountModal() {
  const user = useStore((s) => s.user);
  const logout = useStore((s) => s.logout);
  const openModal = useStore((s) => s.openModal);
  if (!user) return null;

  return (
    <>
      <p className="eyebrow">MY ACCOUNT</p>
      <h2>Hola, {user.name}.</h2>
      <p>{user.email}</p>
      <button
        className="button dark full"
        onClick={() => openModal({ kind: "orders" })}
      >
        Consultar mis pedidos
      </button>
      <button
        className="button full"
        style={{ marginTop: 8, background: "#eeeee5" }}
        onClick={logout}
      >
        Cerrar sesión
      </button>
    </>
  );
}
