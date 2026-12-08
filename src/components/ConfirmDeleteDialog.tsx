"use client";

import React, { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { Product } from "@/types/product";

interface ConfirmDeleteDialogProps {
  product: Product | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: (product: Product) => void;
}

export default function ConfirmDeleteDialog({
  product,
  deleting,
  onCancel,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (product && !dialog.open) {
      dialog.showModal();
    } else if (!product && dialog.open) {
      dialog.close();
    }
  }, [product]);

  function handleClose() {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = "";
    }
    onCancel();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-dialog-title"
      onClose={handleClose}
      className="rounded-3xl bg-[#141418] text-neutral-100 border border-white/15 p-0 max-w-md w-[calc(100%-2rem)] shadow-2xl"
    >
      {product && (
        <div className="p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 id="delete-dialog-title" className="text-lg font-bold text-white">
                Eliminar producto
              </h1>
              <p className="text-sm text-neutral-400 mt-1">
                ¿Seguro que querés eliminar{" "}
                <span className="font-semibold text-white">{product.name}</span>?
                Esta acción lo borrará permanentemente de Supabase PostgreSQL.
              </p>
              <p className="text-xs font-mono text-neutral-500 mt-2">
                ID: {product.id}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              autoFocus
              disabled={deleting}
              onClick={() => dialogRef.current?.close()}
              className="px-4 py-2.5 rounded-xl text-sm font-medium bg-white/5 hover:bg-white/10 text-neutral-200 border border-white/10 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => onConfirm(product)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white transition-colors"
            >
              {deleting ? "Eliminando..." : "Eliminar definitivamente"}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
