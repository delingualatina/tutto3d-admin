"use client";

import React, { useState } from "react";
import { Lock, ArrowRight, AlertCircle, Server } from "lucide-react";
import { getApiBaseUrl, verifyAdminKey } from "@/lib/api";

interface LoginGateProps {
  onAuthenticated: (adminKey: string) => void;
}

export default function LoginGate({ onAuthenticated }: LoginGateProps) {
  const [keyInput, setKeyInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    try {
      const ok = await verifyAdminKey(trimmed);
      if (!ok) {
        setError("Clave de administrador inválida. Verificá ADMIN_API_KEY en api-tutto.");
        return;
      }
      onAuthenticated(trimmed);
    } catch (err) {
      setError(
        err instanceof Error
          ? `No se pudo conectar con la API (${err.message}). Verificá que api-tutto esté activo.`
          : "Error al conectar con la API."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[#0c0c0e]">
      <div className="w-full max-w-md rounded-3xl bg-[#141418] border border-white/10 p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white">
              Tutto3D Admin
            </h1>
            <p className="text-xs font-mono text-neutral-400">
              Gestión de Catálogo • Supabase + Go API
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="admin-api-key"
              className="block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-1"
            >
              Clave de Administrador (ADMIN_API_KEY)
            </label>
            <p id="admin-key-hint" className="text-xs text-neutral-500 mb-2">
              Ingresá la clave configurada en las variables de entorno de Render.
            </p>
            <input
              id="admin-api-key"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              aria-describedby="admin-key-hint"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="••••••••••••••••"
              className="admin-input w-full rounded-xl bg-[#0c0c0e] border border-white/15 px-4 py-3 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-amber-500 transition-colors"
            />
            <div className="field-error mt-1.5 text-xs text-red-400">
              Ingresá tu clave de administrador.
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-3 text-xs text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-semibold text-sm py-3 px-4 transition-colors"
          >
            <span>{loading ? "Verificando..." : "Ingresar al Panel"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/10 flex items-center gap-2 text-[11px] font-mono text-neutral-500">
          <Server className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          <span className="truncate">API: {getApiBaseUrl()}</span>
        </div>
      </div>
    </div>
  );
}
