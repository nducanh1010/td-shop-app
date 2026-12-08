import React from "react";

interface PublicVariant {
  id: number;
  sku: string;
  title: string;
  price: number;
  stock: number;
}

interface PublicProduct {
  id: number;
  name: string;
  slug: string;
  brandName: string | null;
  images: string[] | null;
  variants: PublicVariant[];
}

async function getPublishedProducts(): Promise<PublicProduct[]> {
  const baseUrl =
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
  try {
    const res = await fetch(`${baseUrl}/products/public`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as { data?: PublicProduct[] };
    return Array.isArray(payload?.data) ? payload.data : [];
  } catch {
    return [];
  }
}

export default async function PublishedProducts() {
  const products = await getPublishedProducts();
  if (products.length === 0) {
    return null;
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <div className="mb-6 flex items-baseline justify-between">
        <h2 className="text-2xl font-semibold tracking-tight">
          Sản phẩm nổi bật
        </h2>
        <span className="text-sm text-muted-foreground">
          {products.length} sản phẩm
        </span>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => {
          const firstVariant = product.variants?.[0];
          const firstImage = product.images?.[0];
          return (
            <article
              key={product.id}
              className="flex flex-col overflow-hidden rounded-xl border bg-card p-4 shadow-sm"
            >
              {firstImage ? (
                <img
                  src={firstImage}
                  alt={product.name}
                  className="mb-3 h-48 w-full rounded-lg object-cover"
                />
              ) : null}
              <h3 className="text-base font-medium">{product.name}</h3>
              {product.brandName ? (
                <p className="text-xs text-muted-foreground">
                  {product.brandName}
                </p>
              ) : null}
              {firstVariant ? (
                <p className="mt-auto pt-3 text-sm font-semibold">
                  {Number(firstVariant.price).toLocaleString("vi-VN")} ₫
                </p>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
