"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  LogOut,
  Star,
  Package,
  CheckCircle2,
  AlertCircle,
  HardDrive,
  Crown,
  PauseCircle,
  PlayCircle,
} from "lucide-react";
import { Product } from "@/types/product";
import {
  checkHealth,
  createProduct,
  deleteProduct,
  fetchProducts,
  formatPrice,
  getApiBaseUrl,
  resolveImagePreviewUrl,
  setHeroProduct,
  togglePauseProduct,
  updateProduct,
} from "@/lib/api";
import LoginGate from "./LoginGate";
import ProductFormDialog from "./ProductFormDialog";
import ConfirmDeleteDialog from "./ConfirmDeleteDialog";
import StorageManager from "./StorageManager";

const SESSION_KEY = "tutto3d_admin_key";

export default function AdminDashboard() {
  const [adminKey, setAdminKey] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<"products" | "storage">("products");

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingTarget, setDeletingTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [settingHeroId, setSettingHeroId] = useState<string | null>(null);
  const [togglingPauseId, setTogglingPauseId] = useState<string | null>(null);

  const [toast, setToast] = useState<{ type: "ok" | "err"; message: string } | null>(
    null
  );

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) setAdminKey(saved);
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  const showToast = useCallback((type: "ok" | "err", message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [list, health] = await Promise.all([
        fetchProducts(),
        checkHealth().catch(() => null),
      ]);
      setProducts(list);
      setApiOnline(health?.status === "ok");
    } catch (err) {
      setApiOnline(false);
      setLoadError(
        err instanceof Error ? err.message : "No se pudieron cargar los productos."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (adminKey) {
      loadProducts();
    }
  }, [adminKey, loadProducts]);

  function handleAuthenticated(key: string) {
    try {
      sessionStorage.setItem(SESSION_KEY, key);
    } catch {
      // ignore
    }
    setAdminKey(key);
  }

  function handleLogout() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    setAdminKey(null);
    setProducts([]);
  }

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
      if (stockFilter === "paused" && !p.isPaused) return false;
      if (stockFilter === "active" && p.isPaused) return false;
      if (
        (stockFilter === "in_stock" || stockFilter === "made_to_order") &&
        p.stockStatus !== stockFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.slug} ${p.category} ${p.tagline}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, categoryFilter, stockFilter]);

  const stats = useMemo(() => {
    return {
      total: products.length,
      inStock: products.filter((p) => p.stockStatus === "in_stock" && !p.isPaused).length,
      paused: products.filter((p) => p.isPaused).length,
      featured: products.filter((p) => p.featured).length,
    };
  }, [products]);

  async function handleSaveProduct(product: Product, isEdit: boolean) {
    if (!adminKey) return;
    setSaving(true);
    setFormError(null);
    try {
      if (isEdit && editingProduct) {
        const updated = await updateProduct(editingProduct.id, product, adminKey);
        setProducts((prev) =>
          prev.map((item) => {
            if (item.id === editingProduct.id) return updated;
            return updated.isHero ? { ...item, isHero: false } : item;
          })
        );
        showToast("ok", `Producto "${updated.name}" actualizado.`);
      } else {
        const created = await createProduct(product, adminKey);
        setProducts((prev) => [
          created,
          ...prev.map((item) =>
            created.isHero ? { ...item, isHero: false } : item
          ),
        ]);
        showToast("ok", `Producto "${created.name}" creado.`);
      }
      setFormOpen(false);
      setEditingProduct(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Error al guardar el producto."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSetHero(product: Product) {
    if (!adminKey) return;
    setSettingHeroId(product.id);
    try {
      const updated = await setHeroProduct(product.id, adminKey);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === updated.id ? updated : { ...item, isHero: false }
        )
      );
      showToast(
        "ok",
        `"${updated.name}" ahora es el producto principal de la portada.`
      );
    } catch (err) {
      showToast(
        "err",
        err instanceof Error
          ? err.message
          : "No se pudo fijar el producto principal."
      );
    } finally {
      setSettingHeroId(null);
    }
  }

  async function handleTogglePause(product: Product) {
    if (!adminKey) return;
    setTogglingPauseId(product.id);
    try {
      const updated = await togglePauseProduct(product.id, adminKey);
      setProducts((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      showToast(
        "ok",
        updated.isPaused
          ? `"${updated.name}" pausado (oculto en la tienda).`
          : `"${updated.name}" reactivado (visible en la tienda).`
      );
    } catch (err) {
      showToast(
        "err",
        err instanceof Error
          ? err.message
          : "No se pudo cambiar el estado de pausa."
      );
    } finally {
      setTogglingPauseId(null);
    }
  }

  async function handleDeleteProduct(product: Product) {
    if (!adminKey) return;
    setDeleting(true);
    try {
      await deleteProduct(product.id, adminKey);
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      setDeletingTarget(null);
      showToast("ok", `Producto "${product.name}" eliminado.`);
    } catch (err) {
      showToast(
        "err",
        err instanceof Error ? err.message : "Error al eliminar el producto."
      );
    } finally {
      setDeleting(false);
    }
  }

  if (!hydrated) {
    return null;
  }

  if (!adminKey) {
    return <LoginGate onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0c0c0e] text-neutral-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0c0c0e]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 font-mono font-bold text-sm shrink-0">
              3D
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-extrabold tracking-tight text-white truncate">
                Tutto3D Admin
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-neutral-400">
                <span
                  className={`w-2 h-2 rounded-full ${
                    apiOnline === true
                      ? "bg-emerald-400"
                      : apiOnline === false
                      ? "bg-red-400"
                      : "bg-neutral-500"
                  }`}
                />
                <span className="truncate">{getApiBaseUrl()}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <nav
              aria-label="Secciones del panel"
              className="hidden sm:flex items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/10"
            >
              <button
                type="button"
                onClick={() => setActiveTab("products")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === "products"
                    ? "bg-amber-600 text-white"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Productos</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("storage")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === "storage"
                    ? "bg-amber-600 text-white"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Storage</span>
              </button>
            </nav>

            <button
              type="button"
              onClick={loadProducts}
              disabled={loading}
              title="Recargar catálogo"
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-300 hover:text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("products");
                setEditingProduct(null);
                setFormError(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Nuevo Producto</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Cerrar sesión"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-red-500/15 border border-white/10 hover:border-red-500/30 text-neutral-300 hover:text-red-300 text-sm transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Mobile Section Switcher */}
        <div className="flex sm:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
              activeTab === "products"
                ? "bg-amber-600 text-white border-amber-500"
                : "bg-[#141418] text-neutral-300 border-white/10"
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Productos</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("storage")}
            className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
              activeTab === "storage"
                ? "bg-amber-600 text-white border-amber-500"
                : "bg-[#141418] text-neutral-300 border-white/10"
            }`}
          >
            <HardDrive className="w-4 h-4" />
            <span>Storage</span>
          </button>
        </div>

        {/* Live Toast Region */}
        <div aria-live="polite" className="fixed bottom-5 right-5 z-50">
          {toast && (
            <div
              className={`px-4 py-3 rounded-2xl border shadow-xl text-sm font-medium flex items-center gap-2 ${
                toast.type === "ok"
                  ? "bg-emerald-950/95 border-emerald-500/40 text-emerald-200"
                  : "bg-red-950/95 border-red-500/40 text-red-200"
              }`}
            >
              {toast.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          )}
        </div>

        {activeTab === "storage" ? (
          <StorageManager adminKey={adminKey} onNotify={showToast} />
        ) : (
          <>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[#141418] border border-white/10">
            <div className="flex items-center justify-between text-neutral-400 text-xs font-mono uppercase">
              <span>Total Productos</span>
              <Package className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-extrabold text-white mt-2">{stats.total}</p>
          </div>
          <div className="p-4 rounded-2xl bg-[#141418] border border-white/10">
            <div className="flex items-center justify-between text-neutral-400 text-xs font-mono uppercase">
              <span>En Stock</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-extrabold text-white mt-2">{stats.inStock}</p>
          </div>
          <div className="p-4 rounded-2xl bg-[#141418] border border-white/10">
            <div className="flex items-center justify-between text-neutral-400 text-xs font-mono uppercase">
              <span>Pausados</span>
              <PauseCircle className="w-4 h-4 text-neutral-400" />
            </div>
            <p className="text-2xl font-extrabold text-white mt-2">
              {stats.paused}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#141418] border border-white/10">
            <div className="flex items-center justify-between text-neutral-400 text-xs font-mono uppercase">
              <span>Destacados</span>
              <Star className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-extrabold text-white mt-2">{stats.featured}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Buscar productos"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, slug, categoría..."
              className="w-full rounded-xl bg-[#141418] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <select
            aria-label="Filtrar por categoría"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl bg-[#141418] border border-white/10 px-3.5 py-2.5 text-sm text-neutral-200 focus:outline-none focus:border-amber-500"
          >
            <option value="all">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por estado"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            className="rounded-xl bg-[#141418] border border-white/10 px-3.5 py-2.5 text-sm text-neutral-200 focus:outline-none focus:border-amber-500"
          >
            <option value="all">Todos los estados</option>
            <option value="active">Activos (visibles)</option>
            <option value="paused">Pausados (ocultos)</option>
            <option value="in_stock">En Stock</option>
            <option value="made_to_order">Por Pedido</option>
          </select>
        </div>

        {/* Error state */}
        {loadError && (
          <div
            role="alert"
            className="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 text-sm text-red-300 flex items-center justify-between gap-4"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadProducts}
              className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-xs font-semibold shrink-0"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Responsive Semantic Table */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="products-table-caption"
          className="table-wrapper rounded-2xl border border-white/10 bg-[#141418]"
        >
          <table className="products-table text-left text-sm">
            <caption id="products-table-caption" className="visually-hidden">
              Listado de productos de Tutto3D
            </caption>
            <thead className="bg-[#1b1b21] text-xs font-mono uppercase tracking-wider text-neutral-400">
              <tr>
                <th scope="col" className="py-3.5 px-4 border-b border-white/10">
                  Producto
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-white/10">
                  Categoría
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-white/10">
                  Precio
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-white/10">
                  Stock
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-white/10">
                  Acabados
                </th>
                <th
                  scope="col"
                  className="py-3.5 px-4 border-b border-white/10 text-right"
                >
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-400">
                    Cargando productos desde Supabase...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-400">
                    No se encontraron productos con esos filtros.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr
                    key={product.id}
                    className={`hover:bg-white/[0.02] transition-colors ${
                      product.isPaused ? "opacity-60" : ""
                    }`}
                  >
                    <th scope="row" className="py-3.5 px-4 font-normal text-left">
                      <div className="flex items-center gap-3 min-w-0">
                        {product.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveImagePreviewUrl(product.image)}
                            alt={product.name}
                            className={`w-11 h-11 rounded-xl object-cover bg-[#0c0c0e] border border-white/10 shrink-0 ${
                              product.isPaused ? "grayscale" : ""
                            }`}
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-[#0c0c0e] border border-white/10 shrink-0 flex items-center justify-center text-neutral-600 text-[10px] font-mono">
                            3D
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-white truncate">
                              {product.name}
                            </span>
                            {product.isPaused && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-neutral-700/60 text-neutral-300 border border-white/15 shrink-0">
                                <PauseCircle className="w-3 h-3" />
                                Pausado
                              </span>
                            )}
                            {product.isHero && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                                <Crown className="w-3 h-3" />
                                Hero
                              </span>
                            )}
                            {product.featured && (
                              <Star
                                className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0"
                                aria-label="Destacado"
                              />
                            )}
                          </div>
                          <span className="text-xs font-mono text-neutral-500 block truncate">
                            /{product.slug}
                          </span>
                        </div>
                      </div>
                    </th>

                    <td data-label="Categoría" className="py-3.5 px-4 text-neutral-300">
                      <span className="inline-block px-2.5 py-1 rounded-full text-xs font-mono bg-white/5 border border-white/10">
                        {product.categoryShort || product.category}
                      </span>
                    </td>

                    <td
                      data-label="Precio"
                      className="py-3.5 px-4 font-mono font-bold text-white whitespace-nowrap"
                    >
                      {formatPrice(product.price, product.currency)}
                    </td>

                    <td data-label="Stock" className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-semibold border ${
                          product.stockStatus === "in_stock"
                            ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                            : "bg-sky-500/10 text-sky-300 border-sky-500/30"
                        }`}
                      >
                        {product.stockStatus === "in_stock"
                          ? "En Stock"
                          : "Por Pedido"}
                      </span>
                    </td>

                    <td data-label="Acabados" className="py-3.5 px-4">
                      <div className="flex items-center gap-1">
                        {(product.finishes || []).slice(0, 5).map((f) => (
                          <span
                            key={f.id}
                            title={f.name}
                            className="w-4 h-4 rounded-full border border-white/25"
                            style={{ backgroundColor: f.hex }}
                          />
                        ))}
                        {(product.finishes || []).length > 5 && (
                          <span className="text-xs font-mono text-neutral-500 ml-1">
                            +{product.finishes.length - 5}
                          </span>
                        )}
                      </div>
                    </td>

                    <td data-label="Acciones" className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={togglingPauseId === product.id}
                          onClick={() => handleTogglePause(product)}
                          title={
                            product.isPaused
                              ? "Reactivar producto (volver a mostrar en la tienda)"
                              : "Pausar producto (ocultar de la tienda sin eliminarlo)"
                          }
                          aria-label={
                            product.isPaused
                              ? `Reactivar ${product.name}`
                              : `Pausar ${product.name}`
                          }
                          className={`p-2 rounded-xl border transition-colors ${
                            product.isPaused
                              ? "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30"
                              : "bg-white/5 hover:bg-neutral-500/20 text-neutral-400 hover:text-white border-white/10"
                          }`}
                        >
                          {product.isPaused ? (
                            <PlayCircle className="w-4 h-4" />
                          ) : (
                            <PauseCircle className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={settingHeroId === product.id || product.isHero}
                          onClick={() => handleSetHero(product)}
                          title={
                            product.isHero
                              ? "Producto principal actual en portada"
                              : "Fijar como producto principal (Hero) en portada"
                          }
                          aria-label={`Fijar ${product.name} como principal en portada`}
                          className={`p-2 rounded-xl border transition-colors ${
                            product.isHero
                              ? "bg-amber-500/20 text-amber-300 border-amber-500/40 cursor-default"
                              : "bg-white/5 hover:bg-amber-500/20 text-neutral-400 hover:text-amber-300 border-white/10"
                          }`}
                        >
                          <Crown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(product);
                            setFormError(null);
                            setFormOpen(true);
                          }}
                          aria-label={`Editar ${product.name}`}
                          className="p-2 rounded-xl bg-white/5 hover:bg-amber-500/20 text-neutral-300 hover:text-amber-300 border border-white/10 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTarget(product)}
                          aria-label={`Eliminar ${product.name}`}
                          className="p-2 rounded-xl bg-white/5 hover:bg-red-500/20 text-neutral-300 hover:text-red-300 border border-white/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
          </>
        )}
      </main>

      <ProductFormDialog
        open={formOpen}
        adminKey={adminKey}
        initialProduct={editingProduct}
        saving={saving}
        error={formError}
        onClose={() => {
          setFormOpen(false);
          setEditingProduct(null);
          setFormError(null);
        }}
        onSave={handleSaveProduct}
      />

      <ConfirmDeleteDialog
        product={deletingTarget}
        deleting={deleting}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={handleDeleteProduct}
      />
    </div>
  );
}
