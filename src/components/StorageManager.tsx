"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Upload,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  Search,
  HardDrive,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";
import { StorageFile } from "@/types/product";
import {
  deleteStorageFile,
  fetchStorageFiles,
  formatFileSize,
  uploadStorageFile,
} from "@/lib/api";

interface StorageManagerProps {
  adminKey: string;
  onNotify: (type: "ok" | "err", message: string) => void;
}

export default function StorageManager({
  adminKey,
  onNotify,
}: StorageManagerProps) {
  const [files, setFiles] = useState<StorageFile[]>([]);
  const [bucket, setBucket] = useState("products");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchStorageFiles(adminKey);
      setConfigured(res.configured);
      setBucket(res.bucket || "products");
      setFiles(res.files || []);
    } catch (err) {
      onNotify(
        "err",
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los archivos de Storage."
      );
    } finally {
      setLoading(false);
    }
  }, [adminKey, onNotify]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  async function handleUploadFiles(fileList: FileList | File[]) {
    const list = Array.from(fileList);
    if (list.length === 0) return;

    setUploading(true);
    let successCount = 0;
    try {
      for (const file of list) {
        const uploaded = await uploadStorageFile(file, adminKey);
        setFiles((prev) => [uploaded, ...prev]);
        successCount++;
      }
      onNotify(
        "ok",
        successCount === 1
          ? "Imagen subida a Supabase Storage."
          : `${successCount} imágenes subidas a Supabase Storage.`
      );
    } catch (err) {
      onNotify(
        "err",
        err instanceof Error ? err.message : "Error al subir la imagen."
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleDelete(file: StorageFile) {
    setDeletingName(file.name);
    try {
      await deleteStorageFile(file.name, adminKey);
      setFiles((prev) => prev.filter((f) => f.name !== file.name));
      onNotify("ok", `Archivo "${file.name}" eliminado del bucket.`);
    } catch (err) {
      onNotify(
        "err",
        err instanceof Error ? err.message : "Error al eliminar el archivo."
      );
    } finally {
      setDeletingName(null);
    }
  }

  async function handleCopy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => {
        setCopiedUrl((prev) => (prev === url ? null : prev));
      }, 2000);
    } catch {
      onNotify("err", "No se pudo copiar la URL.");
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return files;
    return files.filter((f) => f.name.toLowerCase().includes(q));
  }, [files, search]);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-amber-400" />
            <span>Supabase Storage</span>
            <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              bucket: {bucket}
            </span>
          </h2>
          <p className="text-sm text-neutral-400 mt-1">
            Subí imágenes desde tu dispositivo y reutilizalas al crear o editar productos.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadFiles}
            disabled={loading}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-300 hover:text-white transition-colors"
            title="Actualizar lista"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            disabled={uploading || configured === false}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>{uploading ? "Subiendo..." : "Subir Imágenes"}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleUploadFiles(e.target.files);
            }}
          />
        </div>
      </div>

      {/* Not configured warning */}
      {configured === false && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 space-y-2 text-sm text-amber-200"
        >
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Supabase Storage todavía no está configurado en api-tutto</span>
          </div>
          <p className="text-xs text-amber-200/80 leading-relaxed">
            Agregá estas variables de entorno en Render (y en tu{" "}
            <code className="font-mono bg-black/30 px-1.5 py-0.5 rounded">.env</code>{" "}
            local) para habilitar el bucket público automáticamente:
          </p>
          <pre className="text-xs font-mono bg-black/40 border border-white/10 rounded-xl p-3 overflow-x-auto text-neutral-200">
{`SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_secret_key
SUPABASE_STORAGE_BUCKET=products`}
          </pre>
        </div>
      )}

      {/* Drag & Drop Zone */}
      {configured !== false && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              handleUploadFiles(e.dataTransfer.files);
            }
          }}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? "border-amber-400 bg-amber-500/10"
              : "border-white/15 bg-[#141418] hover:border-white/25"
          }`}
        >
          <Upload className="w-6 h-6 text-amber-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-white">
            Arrastrá imágenes acá o{" "}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-amber-400 hover:underline font-semibold"
            >
              elegilas desde tu dispositivo
            </button>
          </p>
          <p className="text-xs font-mono text-neutral-500 mt-1">
            JPG, PNG, WEBP, AVIF o GIF • Máximo 10 MB por imagen
          </p>
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          aria-label="Buscar archivos en Storage"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar imagen por nombre..."
          className="w-full rounded-xl bg-[#141418] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
        />
      </div>

      {/* Image Grid */}
      {loading && files.length === 0 ? (
        <div className="rounded-2xl bg-[#141418] border border-white/10 py-14 text-center text-sm text-neutral-400">
          Cargando imágenes del bucket...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#141418] border border-white/10 py-14 text-center text-sm text-neutral-400">
          {files.length === 0
            ? "El bucket está vacío. Subí tu primera imagen para comenzar."
            : "No se encontraron imágenes con ese nombre."}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((file) => (
            <div
              key={file.name}
              className="group rounded-2xl bg-[#141418] border border-white/10 overflow-hidden flex flex-col"
            >
              <div className="relative aspect-square bg-[#0c0c0e] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={file.url}
                  alt={file.name}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              <div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between">
                <div>
                  <p
                    className="text-xs font-mono text-white truncate"
                    title={file.name}
                  >
                    {file.name}
                  </p>
                  <p className="text-[11px] font-mono text-neutral-500 mt-0.5">
                    {formatFileSize(file.size)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(file.url)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-neutral-200 border border-white/10 transition-colors"
                  >
                    {copiedUrl === file.url ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copiada</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar URL</span>
                      </>
                    )}
                  </button>

                  <a
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Abrir ${file.name}`}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300 border border-white/10 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    disabled={deletingName === file.name}
                    onClick={() => handleDelete(file)}
                    aria-label={`Eliminar ${file.name}`}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-neutral-400 hover:text-red-300 border border-white/10 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
