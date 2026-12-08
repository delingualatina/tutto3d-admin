import { Product, StorageFile, StorageListResponse } from "@/types/product";

export function getApiBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
  return base.replace(/\/+$/, "");
}

export function resolveImagePreviewUrl(imagePath: string): string {
  if (!imagePath) return "";
  if (/^https?:\/\//i.test(imagePath) || imagePath.startsWith("data:")) {
    return imagePath;
  }
  const storefront = (
    process.env.NEXT_PUBLIC_STOREFRONT_URL || "https://tutto3d.vercel.app"
  ).replace(/\/+$/, "");
  if (storefront && imagePath.startsWith("/")) {
    return `${storefront}${imagePath}`;
  }
  return imagePath;
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.status === 204) {
    return undefined as T;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || `Error HTTP ${res.status}`, res.status);
  }
  return data as T;
}

export async function verifyAdminKey(adminKey: string): Promise<boolean> {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/verify`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminKey}`,
    },
  });
  if (res.status === 401) return false;
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(data?.error || `Error HTTP ${res.status}`, res.status);
  }
  return true;
}

export async function checkHealth(): Promise<{ status: string; database: string }> {
  const res = await fetch(`${getApiBaseUrl()}/health`, { cache: "no-store" });
  return handleResponse(res);
}

export async function fetchProducts(): Promise<Product[]> {
  const res = await fetch(`${getApiBaseUrl()}/api/products?includePaused=true`, {
    cache: "no-store",
  });
  return handleResponse<Product[]>(res);
}

export async function createProduct(product: Product, adminKey: string): Promise<Product> {
  const res = await fetch(`${getApiBaseUrl()}/api/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminKey}`,
    },
    body: JSON.stringify(product),
  });
  return handleResponse<Product>(res);
}

export async function updateProduct(
  id: string,
  product: Product,
  adminKey: string
): Promise<Product> {
  const res = await fetch(`${getApiBaseUrl()}/api/products/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminKey}`,
    },
    body: JSON.stringify(product),
  });
  return handleResponse<Product>(res);
}

export async function deleteProduct(id: string, adminKey: string): Promise<void> {
  const res = await fetch(`${getApiBaseUrl()}/api/products/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${adminKey}`,
    },
  });
  return handleResponse<void>(res);
}

export async function setHeroProduct(
  id: string,
  adminKey: string
): Promise<Product> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/products/${encodeURIComponent(id)}/set-hero`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
      },
    }
  );
  return handleResponse<Product>(res);
}

export async function togglePauseProduct(
  id: string,
  adminKey: string
): Promise<Product> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/products/${encodeURIComponent(id)}/toggle-pause`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
      },
    }
  );
  return handleResponse<Product>(res);
}

export function formatPrice(price: number, currency = "ARS"): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(price);
}

export async function fetchStorageFiles(
  adminKey: string
): Promise<StorageListResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/storage/files`, {
    headers: {
      Authorization: `Bearer ${adminKey}`,
    },
    cache: "no-store",
  });
  return handleResponse<StorageListResponse>(res);
}

export async function uploadStorageFile(
  file: File,
  adminKey: string
): Promise<StorageFile> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${getApiBaseUrl()}/api/storage/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminKey}`,
    },
    body: formData,
  });
  return handleResponse<StorageFile>(res);
}

export async function deleteStorageFile(
  name: string,
  adminKey: string
): Promise<void> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/storage/files/${encodeURIComponent(name)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${adminKey}`,
      },
    }
  );
  return handleResponse<void>(res);
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
