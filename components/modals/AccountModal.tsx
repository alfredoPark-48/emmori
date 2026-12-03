"use client";

import { useStore } from "@/store/StoreProvider";

export function AccountModal() {
  const { user, logout, openModal } = useStore();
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
