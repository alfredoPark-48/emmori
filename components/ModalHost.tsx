"use client";

import { Modal } from "./Modal";
import { AccountModal } from "./modals/AccountModal";
import { AdminModal } from "./modals/AdminModal";
import { AuthModal } from "./modals/AuthModal";
import { CheckoutModal } from "./modals/CheckoutModal";
import { CustomizeModal } from "./modals/CustomizeModal";
import { ConfirmationModal } from "./modals/ConfirmationModal";
import { OrdersModal } from "./modals/OrdersModal";
import { useStore } from "@/store/useStore";

/** Renders whichever modal view the store has active. */
export function ModalHost() {
  const modal = useStore((s) => s.modal);

  if (modal.kind === "none") return null;

  return (
    <Modal>
      {modal.kind === "auth" && <AuthModal mode={modal.mode} />}
      {modal.kind === "account" && <AccountModal />}
      {modal.kind === "customize" && (
        <CustomizeModal productId={modal.productId} />
      )}
      {modal.kind === "checkout" && <CheckoutModal />}
      {modal.kind === "confirmation" && <ConfirmationModal order={modal.order} />}
      {modal.kind === "orders" && <OrdersModal />}
      {modal.kind === "admin" && <AdminModal />}
    </Modal>
  );
}
