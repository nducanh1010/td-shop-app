import { apiFetch } from "@/lib/api";

export interface ProductVariant {
  id?: number;
  sku: string;
  title: string;
  price: number;
  stock: number;
  attributes?: Record<string, string> | null;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  condition: "NEW" | "USED";
  brandName: string | null;
  images: string[] | null;
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  publishToWeb: boolean;
  variants: ProductVariant[];
  createdAt?: string;
}

export interface CreateProductInput {
  name: string;
  description?: string;
  condition: "NEW" | "USED";
  brandName?: string;
  images: string[];
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  publishToWeb: boolean;
  variants: ProductVariant[];
}

export interface PresignedUploadResult {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  expiresIn: number;
}

export async function fetchProducts(
  token: string,
  search?: string,
): Promise<Product[]> {
  const qs = search?.trim()
    ? `?search=${encodeURIComponent(search.trim())}`
    : "";
  return apiFetch<Product[]>(`/products${qs}`, { token });
}

export async function createProduct(
  token: string,
  payload: CreateProductInput,
): Promise<Product> {
  return apiFetch<Product>("/products", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

export async function updateProduct(
  token: string,
  id: number,
  payload: Partial<CreateProductInput>,
): Promise<Product> {
  return apiFetch<Product>(`/products/${id}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(payload),
  });
}

export async function deleteProduct(
  token: string,
  id: number,
): Promise<{ deleted: boolean; id: number }> {
  return apiFetch<{ deleted: boolean; id: number }>(`/products/${id}`, {
    method: "DELETE",
    token,
  });
}

export async function requestPresignedUploadUrl(
  token: string,
  fileName: string,
  contentType: string,
): Promise<PresignedUploadResult> {
  return apiFetch<PresignedUploadResult>("/products/upload-url", {
    method: "POST",
    token,
    body: JSON.stringify({ fileName, contentType, folder: "products" }),
  });
}

export async function uploadFileToStorage(
  token: string,
  file: File,
): Promise<string> {
  const presigned = await requestPresignedUploadUrl(
    token,
    file.name,
    file.type || "application/octet-stream",
  );
  const res = await fetch(presigned.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": file.type || "application/octet-stream",
    },
    body: file,
  });
  if (!res.ok) {
    throw new Error(`Upload failed (${res.status})`);
  }
  return presigned.publicUrl;
}
