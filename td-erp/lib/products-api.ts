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
  productContext?: Record<string, unknown>;
  publishToWeb: boolean;
  variants: ProductVariant[];
}

export interface PresignedUploadResult {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  expiresIn: number;
}

export function fetchProducts(search?: string): Promise<Product[]> {
  const qs = search?.trim()
    ? `?search=${encodeURIComponent(search.trim())}`
    : "";
  return apiFetch<Product[]>(`/products${qs}`);
}

export function createProduct(payload: CreateProductInput): Promise<Product> {
  return apiFetch<Product>("/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProduct(
  id: number,
  payload: Partial<CreateProductInput>,
): Promise<Product> {
  return apiFetch<Product>(`/products/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteProduct(
  id: number,
): Promise<{ deleted: boolean; id: number }> {
  return apiFetch<{ deleted: boolean; id: number }>(`/products/${id}`, {
    method: "DELETE",
  });
}

export async function uploadFileToStorage(file: File): Promise<string> {
  const presigned = await apiFetch<PresignedUploadResult>(
    "/products/upload-url",
    {
      method: "POST",
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type || "application/octet-stream",
        folder: "products",
      }),
    },
  );

  const res = await fetch(presigned.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!res.ok) {
    throw new Error(`Upload failed (${res.status})`);
  }
  return presigned.publicUrl;
}
