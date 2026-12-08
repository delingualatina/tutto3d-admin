"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Plus,
  Trash2,
  Image as ImageIcon,
  Palette,
  Save,
  Upload,
  HardDrive,
  RefreshCw,
  Check,
} from "lucide-react";
import {
  MaterialFinish,
  PRESET_CATEGORIES,
  Product,
  StorageFile,
  createEmptyProduct,
  slugify,
} from "@/types/product";
import {
  fetchStorageFiles,
  resolveImagePreviewUrl,
  uploadStorageFile,
} from "@/lib/api";

interface ProductFormDialogProps {
  open: boolean;
  adminKey: string;
  initialProduct: Product | null; // null = create mode
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (product: Product, isEdit: boolean) => Promise<void>;
}

export default function ProductFormDialog({
  open,
  adminKey,
  initialProduct,
  saving,
  error,
  onClose,
  onSave,
}: ProductFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const galleryFileInputRef = useRef<HTMLInputElement>(null);
  const isEdit = initialProduct !== null;

  const [form, setForm] = useState<Product>(createEmptyProduct());
  const [slugTouched, setSlugTouched] = useState(false);
  const [newGalleryUrl, setNewGalleryUrl] = useState("");

  // Storage upload & picker state
  const [uploadingTarget, setUploadingTarget] = useState<"main" | "gallery" | null>(
    null
  );
  const [storagePickerTarget, setStoragePickerTarget] = useState<
    "main" | "gallery" | null
  >(null);
  const [storageFiles, setStorageFiles] = useState<StorageFile[]>([]);
  const [storageConfigured, setStorageConfigured] = useState<boolean | null>(null);
  const [loadingStorage, setLoadingStorage] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (initialProduct) {
        setForm({
          ...createEmptyProduct(),
          ...initialProduct,
          dimensions: {
            ...createEmptyProduct().dimensions,
            ...initialProduct.dimensions,
          },
          specs: {
            ...createEmptyProduct().specs,
            ...initialProduct.specs,
          },
          galleryImages: [...(initialProduct.galleryImages || [])],
          finishes: (initialProduct.finishes || []).map((f) => ({ ...f })),
        });
        setSlugTouched(true);
      } else {
        setForm(createEmptyProduct());
        setSlugTouched(false);
      }
      setNewGalleryUrl("");
      setStoragePickerTarget(null);
      setMediaError(null);
    }
  }, [open, initialProduct]);

  async function openStoragePicker(target: "main" | "gallery") {
    if (storagePickerTarget === target) {
      setStoragePickerTarget(null);
      return;
    }
    setStoragePickerTarget(target);
    setMediaError(null);
    setLoadingStorage(true);
    try {
      const res = await fetchStorageFiles(adminKey);
      setStorageConfigured(res.configured);
      setStorageFiles(res.files || []);
    } catch (err) {
      setMediaError(
        err instanceof Error
          ? err.message
          : "No se pudo cargar Supabase Storage."
      );
    } finally {
      setLoadingStorage(false);
    }
  }

  async function handleDeviceUpload(
    files: FileList | null,
    target: "main" | "gallery"
  ) {
    if (!files || files.length === 0) return;
    setUploadingTarget(target);
    setMediaError(null);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const uploaded = await uploadStorageFile(file, adminKey);
        uploadedUrls.push(uploaded.url);
        setStorageFiles((prev) => [uploaded, ...prev]);
      }

      if (target === "main" && uploadedUrls[0]) {
        setForm((prev) => ({
          ...prev,
          image: uploadedUrls[0],
          galleryImages: prev.galleryImages.includes(uploadedUrls[0])
            ? prev.galleryImages
            : [uploadedUrls[0], ...prev.galleryImages],
        }));
      } else if (target === "gallery") {
        setForm((prev) => ({
          ...prev,
          image: prev.image || uploadedUrls[0] || "",
          galleryImages: [
            ...prev.galleryImages,
            ...uploadedUrls.filter((u) => !prev.galleryImages.includes(u)),
          ],
        }));
      }
    } catch (err) {
      setMediaError(
        err instanceof Error
          ? err.message
          : "Error al subir la imagen a Supabase Storage."
      );
    } finally {
      setUploadingTarget(null);
      if (mainFileInputRef.current) mainFileInputRef.current.value = "";
      if (galleryFileInputRef.current) galleryFileInputRef.current.value = "";
    }
  }

  function handleSelectFromStorage(url: string) {
    if (storagePickerTarget === "main") {
      setForm((prev) => ({
        ...prev,
        image: url,
        galleryImages: prev.galleryImages.includes(url)
          ? prev.galleryImages
          : [url, ...prev.galleryImages],
      }));
      setStoragePickerTarget(null);
    } else if (storagePickerTarget === "gallery") {
      setForm((prev) => ({
        ...prev,
        image: prev.image || url,
        galleryImages: prev.galleryImages.includes(url)
          ? prev.galleryImages
          : [...prev.galleryImages, url],
      }));
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleDialogClose() {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = "";
    }
    onClose();
  }

  function updateField<K extends keyof Product>(key: K, value: Product[K]) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "name" && !isEdit && !slugTouched) {
        const auto = slugify(String(value));
        next.slug = auto;
        next.id = auto;
      }
      return next;
    });
  }

  function handleCategorySelect(categoryValue: string) {
    const preset = PRESET_CATEGORIES.find((c) => c.value === categoryValue);
    setForm((prev) => ({
      ...prev,
      category: categoryValue,
      categoryShort: preset ? preset.short : prev.categoryShort,
    }));
  }

  function addGalleryImage() {
    const url = newGalleryUrl.trim();
    if (!url) return;
    setForm((prev) => ({
      ...prev,
      galleryImages: [...prev.galleryImages, url],
    }));
    setNewGalleryUrl("");
  }

  function removeGalleryImage(index: number) {
    setForm((prev) => ({
      ...prev,
      galleryImages: prev.galleryImages.filter((_, i) => i !== index),
    }));
  }

  function addFinish() {
    const nextFinish: MaterialFinish = {
      id: `acabado-${form.finishes.length + 1}`,
      name: "",
      hex: "#E5DFD3",
      description: "",
    };
    setForm((prev) => ({
      ...prev,
      finishes: [...prev.finishes, nextFinish],
    }));
  }

  function updateFinish(index: number, patch: Partial<MaterialFinish>) {
    setForm((prev) => ({
      ...prev,
      finishes: prev.finishes.map((f, i) => {
        if (i !== index) return f;
        const updated = { ...f, ...patch };
        if (patch.name !== undefined && (!f.id || f.id.startsWith("acabado-"))) {
          const generated = slugify(patch.name);
          if (generated) updated.id = generated;
        }
        return updated;
      }),
    }));
  }

  function removeFinish(index: number) {
    setForm((prev) => ({
      ...prev,
      finishes: prev.finishes.filter((_, i) => i !== index),
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedGallery = form.galleryImages.filter((u) => u.trim() !== "");
    if (cleanedGallery.length === 0 && form.image.trim()) {
      cleanedGallery.push(form.image.trim());
    }

    const payload: Product = {
      ...form,
      id: (form.id || form.slug || slugify(form.name)).trim(),
      slug: slugify(form.slug || form.name),
      price: Number(form.price) || 0,
      rating: Number(form.rating) || 5.0,
      reviewsCount: Number(form.reviewsCount) || 0,
      galleryImages: cleanedGallery,
      finishes: form.finishes
        .filter((f) => f.name.trim() !== "")
        .map((f) => ({
          ...f,
          id: f.id.trim() || slugify(f.name) || "default",
        })),
    };

    await onSave(payload, isEdit);
  }

  const inputClass =
    "admin-input w-full rounded-xl bg-[#0c0c0e] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-amber-500 transition-colors";
  const labelClass =
    "block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-1.5";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="product-form-title"
      onClose={handleDialogClose}
      className="rounded-3xl bg-[#141418] text-neutral-100 border border-white/15 p-0 max-w-4xl w-[calc(100%-1.5rem)] max-h-[90vh] shadow-2xl overflow-hidden"
    >
      {open && (
        <form onSubmit={handleSubmit} className="flex flex-col max-h-[90vh]">
          {/* Sticky Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#141418] shrink-0">
            <div>
              <h1 id="product-form-title" className="text-lg font-extrabold text-white">
                {isEdit ? `Editar: ${initialProduct?.name}` : "Nuevo Producto"}
              </h1>
              <p className="text-xs font-mono text-neutral-400">
                {isEdit
                  ? `ID: ${initialProduct?.id}`
                  : "Completá los datos para publicar en Supabase"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Cerrar formulario"
              className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="overflow-y-auto px-6 py-5 space-y-8">
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            {/* Section 1: Basic Info */}
            <section className="space-y-4">
              <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400">
                1. Información General
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-name" className={labelClass}>
                    Nombre *
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    required
                    autoFocus
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    placeholder="Ej: Lámpara Constelación"
                    className={inputClass}
                  />
                  <div className="field-error mt-1 text-xs text-red-400">
                    El nombre es obligatorio.
                  </div>
                </div>

                <div>
                  <label htmlFor="prod-slug" className={labelClass}>
                    Slug (URL) *
                  </label>
                  <p id="slug-hint" className="text-[11px] text-neutral-500 mb-1">
                    Minúsculas y guiones, ej: lampara-constelacion
                  </p>
                  <input
                    id="prod-slug"
                    type="text"
                    required
                    pattern="[a-z0-9\-]+"
                    aria-describedby="slug-hint"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      updateField("slug", e.target.value);
                    }}
                    placeholder="lampara-constelacion"
                    className={`${inputClass} font-mono`}
                  />
                  <div className="field-error mt-1 text-xs text-red-400">
                    Usá solo letras minúsculas, números y guiones.
                  </div>
                </div>

                <div>
                  <label htmlFor="prod-category" className={labelClass}>
                    Categoría *
                  </label>
                  <input
                    id="prod-category"
                    list="preset-categories"
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) => handleCategorySelect(e.target.value)}
                    placeholder="Lámparas (Línea Lumina)"
                    className={inputClass}
                  />
                  <datalist id="preset-categories">
                    {PRESET_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="prod-category-short" className={labelClass}>
                    Etiqueta Corta (Badge)
                  </label>
                  <input
                    id="prod-category-short"
                    type="text"
                    value={form.categoryShort || ""}
                    onChange={(e) => updateField("categoryShort", e.target.value)}
                    placeholder="Lámpara Lumina"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-tagline" className={labelClass}>
                  Bajada / Tagline
                </label>
                <input
                  id="prod-tagline"
                  type="text"
                  value={form.tagline}
                  onChange={(e) => updateField("tagline", e.target.value)}
                  placeholder="Diseño paramétrico estriado con microperforaciones de luz"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="prod-description" className={labelClass}>
                  Descripción Completa
                </label>
                <textarea
                  id="prod-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Descripción detallada del producto..."
                  className={inputClass}
                />
              </div>
            </section>

            {/* Section 2: Pricing & Stock */}
            <section className="space-y-4 pt-4 border-t border-white/10">
              <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400">
                2. Precio, Stock y Destacado
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="prod-price" className={labelClass}>
                    Precio *
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    required
                    min={0}
                    step="1"
                    value={form.price}
                    onChange={(e) => updateField("price", Number(e.target.value))}
                    className={`${inputClass} font-mono`}
                  />
                </div>

                <div>
                  <label htmlFor="prod-currency" className={labelClass}>
                    Moneda
                  </label>
                  <select
                    id="prod-currency"
                    value={form.currency}
                    onChange={(e) => updateField("currency", e.target.value)}
                    className={inputClass}
                  >
                    <option value="ARS">ARS ($)</option>
                    <option value="USD">USD (US$)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-stock-status" className={labelClass}>
                    Estado de Stock
                  </label>
                  <select
                    id="prod-stock-status"
                    value={form.stockStatus}
                    onChange={(e) =>
                      updateField(
                        "stockStatus",
                        e.target.value as "in_stock" | "made_to_order"
                      )
                    }
                    className={inputClass}
                  >
                    <option value="in_stock">En Stock (in_stock)</option>
                    <option value="made_to_order">Por Pedido (made_to_order)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-stock-text" className={labelClass}>
                    Texto de Disponibilidad
                  </label>
                  <input
                    id="prod-stock-text"
                    type="text"
                    value={form.stockText}
                    onChange={(e) => updateField("stockText", e.target.value)}
                    placeholder="En Stock (Entrega Inmediata)"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="prod-installments" className={labelClass}>
                    Texto de Cuotas / Transferencia
                  </label>
                  <input
                    id="prod-installments"
                    type="text"
                    value={form.installmentsText}
                    onChange={(e) => updateField("installmentsText", e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
                <label className="flex items-center gap-3 p-3 rounded-xl bg-[#0c0c0e] border border-white/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => updateField("featured", e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded"
                  />
                  <span className="text-sm font-medium text-white">
                    Producto Destacado
                  </span>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl bg-[#0c0c0e] border border-amber-500/30 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isHero)}
                    onChange={(e) => updateField("isHero", e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded"
                  />
                  <span className="text-sm font-medium text-amber-300">
                    Principal (Portada Hero)
                  </span>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl bg-[#0c0c0e] border border-white/15 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isPaused)}
                    onChange={(e) => updateField("isPaused", e.target.checked)}
                    className="w-4 h-4 accent-neutral-400 rounded"
                  />
                  <span className="text-sm font-medium text-neutral-300">
                    Pausar (oculto en web)
                  </span>
                </label>

                <div>
                  <label htmlFor="prod-rating" className={labelClass}>
                    Rating (0 - 5)
                  </label>
                  <input
                    id="prod-rating"
                    type="number"
                    min={0}
                    max={5}
                    step="0.1"
                    value={form.rating}
                    onChange={(e) => updateField("rating", Number(e.target.value))}
                    className={`${inputClass} font-mono`}
                  />
                </div>

                <div>
                  <label htmlFor="prod-reviews" className={labelClass}>
                    Reseñas
                  </label>
                  <input
                    id="prod-reviews"
                    type="number"
                    min={0}
                    step="1"
                    value={form.reviewsCount}
                    onChange={(e) => updateField("reviewsCount", Number(e.target.value))}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Images */}
            <section className="space-y-4 pt-4 border-t border-white/10">
              <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400 flex items-center gap-2">
                <ImageIcon className="w-3.5 h-3.5" />
                3. Imágenes (Dispositivo / Supabase Storage / URL)
              </h2>

              {mediaError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300"
                >
                  {mediaError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
                <div className="md:col-span-3 space-y-2.5">
                  <label htmlFor="prod-image" className={labelClass}>
                    Imagen Principal
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={uploadingTarget !== null}
                      onClick={() => mainFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingTarget === "main"
                          ? "Subiendo..."
                          : "Subir desde dispositivo"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openStoragePicker("main")}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        storagePickerTarget === "main"
                          ? "bg-amber-600 text-white border-amber-500"
                          : "bg-white/5 hover:bg-white/10 text-neutral-200 border-white/15"
                      }`}
                    >
                      <HardDrive className="w-3.5 h-3.5" />
                      <span>Elegir desde Storage</span>
                    </button>
                    <input
                      ref={mainFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      className="hidden"
                      onChange={(e) => handleDeviceUpload(e.target.files, "main")}
                    />
                  </div>
                  <input
                    id="prod-image"
                    type="text"
                    value={form.image}
                    onChange={(e) => updateField("image", e.target.value)}
                    placeholder="/images/lampara-constelacion.jpg o https://..."
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div className="flex justify-center">
                  {form.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveImagePreviewUrl(form.image)}
                      alt="Vista previa"
                      className="w-24 h-24 rounded-2xl object-cover border border-white/15 bg-[#0c0c0e]"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl border border-dashed border-white/15 bg-[#0c0c0e] flex items-center justify-center text-neutral-600 text-xs">
                      Sin imagen
                    </div>
                  )}
                </div>
              </div>

              {/* Inline Storage Picker Drawer */}
              {storagePickerTarget && (
                <div className="rounded-2xl bg-[#0c0c0e] border border-amber-500/30 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono text-amber-300 font-semibold">
                      {storagePickerTarget === "main"
                        ? "Seleccioná una imagen de Supabase Storage como Imagen Principal:"
                        : "Hacé clic en imágenes de Supabase Storage para agregarlas a la Galería:"}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openStoragePicker(storagePickerTarget)}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10"
                        title="Cerrar selector"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {loadingStorage ? (
                    <div className="py-6 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Cargando bucket...</span>
                    </div>
                  ) : storageConfigured === false ? (
                    <p className="text-xs text-amber-200/80 py-2">
                      Configurá{" "}
                      <code className="font-mono bg-white/10 px-1 rounded">
                        SUPABASE_URL
                      </code>{" "}
                      y{" "}
                      <code className="font-mono bg-white/10 px-1 rounded">
                        SUPABASE_SERVICE_ROLE_KEY
                      </code>{" "}
                      en Render para habilitar Supabase Storage.
                    </p>
                  ) : storageFiles.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-4 text-center">
                      No hay imágenes en el bucket todavía. Usá &ldquo;Subir desde
                      dispositivo&rdquo; para cargar la primera.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 max-h-56 overflow-y-auto pr-1">
                      {storageFiles.map((file) => {
                        const isSelected =
                          storagePickerTarget === "main"
                            ? form.image === file.url
                            : form.galleryImages.includes(file.url);
                        return (
                          <button
                            key={file.name}
                            type="button"
                            onClick={() => handleSelectFromStorage(file.url)}
                            className={`relative group aspect-square rounded-xl overflow-hidden border transition-all ${
                              isSelected
                                ? "border-amber-400 ring-2 ring-amber-400/40"
                                : "border-white/10 hover:border-amber-500/60"
                            }`}
                            title={file.name}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={file.url}
                              alt={file.name}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                            {isSelected && (
                              <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-amber-500 text-black flex items-center justify-center">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={labelClass + " mb-0"}>
                    Galería de Imágenes ({form.galleryImages.length})
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={uploadingTarget !== null}
                      onClick={() => galleryFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingTarget === "gallery"
                          ? "Subiendo..."
                          : "Subir fotos"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openStoragePicker("gallery")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        storagePickerTarget === "gallery"
                          ? "bg-amber-600 text-white border-amber-500"
                          : "bg-white/5 hover:bg-white/10 text-neutral-200 border-white/15"
                      }`}
                    >
                      <HardDrive className="w-3.5 h-3.5" />
                      <span>Desde Storage</span>
                    </button>
                    <input
                      ref={galleryFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      multiple
                      className="hidden"
                      onChange={(e) =>
                        handleDeviceUpload(e.target.files, "gallery")
                      }
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newGalleryUrl}
                    onChange={(e) => setNewGalleryUrl(e.target.value)}
                    placeholder="O pegar URL manualmente..."
                    className={`${inputClass} font-mono`}
                  />
                  <button
                    type="button"
                    onClick={addGalleryImage}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium text-white shrink-0 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Agregar
                  </button>
                </div>
                {form.galleryImages.length > 0 && (
                  <ul className="space-y-1.5">
                    {form.galleryImages.map((url, idx) => (
                      <li
                        key={`${url}-${idx}`}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#0c0c0e] border border-white/10 text-xs font-mono text-neutral-300"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={resolveImagePreviewUrl(url)}
                            alt={`Galería ${idx + 1}`}
                            className="w-8 h-8 rounded-lg object-cover border border-white/10 shrink-0"
                          />
                          <span className="truncate">{url}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeGalleryImage(idx)}
                          aria-label={`Quitar imagen ${idx + 1}`}
                          className="text-neutral-500 hover:text-red-400 p-1 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* Section 4: Dimensions & Specs */}
            <section className="space-y-4 pt-4 border-t border-white/10">
              <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400">
                4. Dimensiones y Ficha Técnica
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label htmlFor="dim-height" className={labelClass}>
                    Alto
                  </label>
                  <input
                    id="dim-height"
                    type="text"
                    value={form.dimensions.height}
                    onChange={(e) =>
                      updateField("dimensions", {
                        ...form.dimensions,
                        height: e.target.value,
                      })
                    }
                    placeholder="24 cm"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="dim-diameter" className={labelClass}>
                    Diámetro
                  </label>
                  <input
                    id="dim-diameter"
                    type="text"
                    value={form.dimensions.diameter || ""}
                    onChange={(e) =>
                      updateField("dimensions", {
                        ...form.dimensions,
                        diameter: e.target.value,
                      })
                    }
                    placeholder="18 cm"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="dim-width" className={labelClass}>
                    Ancho
                  </label>
                  <input
                    id="dim-width"
                    type="text"
                    value={form.dimensions.width || ""}
                    onChange={(e) =>
                      updateField("dimensions", {
                        ...form.dimensions,
                        width: e.target.value,
                      })
                    }
                    placeholder="21 cm"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="dim-depth" className={labelClass}>
                    Profundidad
                  </label>
                  <input
                    id="dim-depth"
                    type="text"
                    value={form.dimensions.depth || ""}
                    onChange={(e) =>
                      updateField("dimensions", {
                        ...form.dimensions,
                        depth: e.target.value,
                      })
                    }
                    placeholder="15 cm"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="dim-weight" className={labelClass}>
                    Peso
                  </label>
                  <input
                    id="dim-weight"
                    type="text"
                    value={form.dimensions.weight}
                    onChange={(e) =>
                      updateField("dimensions", {
                        ...form.dimensions,
                        weight: e.target.value,
                      })
                    }
                    placeholder="420 g"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="spec-layer" className={labelClass}>
                    Resolución de Capa
                  </label>
                  <input
                    id="spec-layer"
                    type="text"
                    value={form.specs.layerResolution}
                    onChange={(e) =>
                      updateField("specs", {
                        ...form.specs,
                        layerResolution: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="spec-material" className={labelClass}>
                    Material
                  </label>
                  <input
                    id="spec-material"
                    type="text"
                    value={form.specs.material}
                    onChange={(e) =>
                      updateField("specs", { ...form.specs, material: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="spec-time" className={labelClass}>
                    Tiempo de Producción
                  </label>
                  <input
                    id="spec-time"
                    type="text"
                    value={form.specs.productionTime}
                    onChange={(e) =>
                      updateField("specs", {
                        ...form.specs,
                        productionTime: e.target.value,
                      })
                    }
                    placeholder="16 horas de impresión aditiva"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="spec-bulb" className={labelClass}>
                    Foco / Portalámpara (Lámparas)
                  </label>
                  <input
                    id="spec-bulb"
                    type="text"
                    value={form.specs.bulbSocket || ""}
                    onChange={(e) =>
                      updateField("specs", {
                        ...form.specs,
                        bulbSocket: e.target.value,
                      })
                    }
                    placeholder="E27 LED Cálido 2700K (Incluido)"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="spec-cable" className={labelClass}>
                    Cable (Lámparas)
                  </label>
                  <input
                    id="spec-cable"
                    type="text"
                    value={form.specs.cableType || ""}
                    onChange={(e) =>
                      updateField("specs", {
                        ...form.specs,
                        cableType: e.target.value,
                      })
                    }
                    placeholder="Cable textil con interruptor"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="spec-pickups" className={labelClass}>
                    Captación / Preamp (Instrumentos)
                  </label>
                  <input
                    id="spec-pickups"
                    type="text"
                    value={form.specs.pickups || ""}
                    onChange={(e) =>
                      updateField("specs", { ...form.specs, pickups: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="spec-tuning" className={labelClass}>
                    Clavijero / Afinación (Instrumentos)
                  </label>
                  <input
                    id="spec-tuning"
                    type="text"
                    value={form.specs.tuning || ""}
                    onChange={(e) =>
                      updateField("specs", { ...form.specs, tuning: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="spec-irrigation" className={labelClass}>
                    Sistema Botánico / Riego (DecoVerde)
                  </label>
                  <input
                    id="spec-irrigation"
                    type="text"
                    value={form.specs.irrigation || ""}
                    onChange={(e) =>
                      updateField("specs", {
                        ...form.specs,
                        irrigation: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* Section 5: Finishes */}
            <section className="space-y-4 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400 flex items-center gap-2">
                  <Palette className="w-3.5 h-3.5" />
                  5. Acabados y Colores ({form.finishes.length})
                </h2>
                <button
                  type="button"
                  onClick={addFinish}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold border border-amber-500/30 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar Acabado
                </button>
              </div>

              <div className="space-y-3">
                {form.finishes.map((finish, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-[#0c0c0e] border border-white/10 items-center"
                  >
                    <div className="sm:col-span-2 flex items-center gap-2">
                      <input
                        type="color"
                        aria-label={`Color acabado ${idx + 1}`}
                        value={finish.hex || "#F6F3EE"}
                        onChange={(e) => updateFinish(idx, { hex: e.target.value })}
                        className="w-9 h-9 rounded-lg bg-transparent border border-white/15 cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        aria-label={`Hex acabado ${idx + 1}`}
                        value={finish.hex}
                        onChange={(e) => updateFinish(idx, { hex: e.target.value })}
                        className="w-full rounded-lg bg-[#141418] border border-white/10 px-2 py-1.5 text-xs font-mono text-neutral-200"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        aria-label={`Nombre acabado ${idx + 1}`}
                        value={finish.name}
                        onChange={(e) => updateFinish(idx, { name: e.target.value })}
                        placeholder="Nombre (ej: Arena Cálida)"
                        className="w-full rounded-lg bg-[#141418] border border-white/10 px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        aria-label={`Descripción acabado ${idx + 1}`}
                        value={finish.description}
                        onChange={(e) =>
                          updateFinish(idx, { description: e.target.value })
                        }
                        placeholder="Descripción del acabado"
                        className="w-full rounded-lg bg-[#141418] border border-white/10 px-3 py-2 text-xs text-neutral-300"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeFinish(idx)}
                        aria-label={`Eliminar acabado ${idx + 1}`}
                        className="p-2 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sticky Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-white/10 bg-[#141418] shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => dialogRef.current?.close()}
              className="px-4 py-2.5 rounded-xl text-sm font-medium bg-white/5 hover:bg-white/10 text-neutral-200 border border-white/10 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? "Guardando..."
                  : isEdit
                  ? "Guardar Cambios"
                  : "Crear Producto"}
              </span>
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
