"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  createProduct,
  deleteProduct,
  fetchProducts,
  Product,
  ProductVariant,
  updateProduct,
  uploadFileToStorage,
} from "@/lib/products-api";

const EMPTY_VARIANT: ProductVariant = {
  sku: "",
  title: "Mặc định",
  price: 0,
  stock: 0,
};

export default function ProductsPage() {
  const { accessToken } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [name, setName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [description, setDescription] = useState("");
  const [weightKg, setWeightKg] = useState(0.5);
  const [lengthCm, setLengthCm] = useState(10);
  const [widthCm, setWidthCm] = useState(10);
  const [heightCm, setHeightCm] = useState(10);
  const [publishToWeb, setPublishToWeb] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([
    { ...EMPTY_VARIANT },
  ]);

  const loadProducts = useCallback(
    async (query?: string) => {
      if (!accessToken) return;
      setLoading(true);
      try {
        const list = await fetchProducts(accessToken, query);
        setProducts(list);
      } catch (err) {
        const msg =
          err instanceof ApiClientError
            ? err.message
            : "Không thể tải danh sách sản phẩm";
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [accessToken],
  );

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  function openCreateDialog() {
    setEditingId(null);
    setName("");
    setBrandName("");
    setDescription("");
    setWeightKg(0.5);
    setLengthCm(10);
    setWidthCm(10);
    setHeightCm(10);
    setPublishToWeb(false);
    setImages([]);
    setVariants([{ ...EMPTY_VARIANT }]);
    setDialogOpen(true);
  }

  function openEditDialog(product: Product) {
    setEditingId(product.id);
    setName(product.name);
    setBrandName(product.brandName || "");
    setDescription(product.description || "");
    setWeightKg(Number(product.weightKg) || 0.5);
    setLengthCm(product.lengthCm || 10);
    setWidthCm(product.widthCm || 10);
    setHeightCm(product.heightCm || 10);
    setPublishToWeb(Boolean(product.publishToWeb));
    setImages(product.images ?? []);
    setVariants(
      product.variants?.length
        ? product.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            title: v.title,
            price: Number(v.price),
            stock: Number(v.stock),
          }))
        : [{ ...EMPTY_VARIANT }],
    );
    setDialogOpen(true);
  }

  async function handleImageUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !accessToken) return;
    setUploading(true);
    try {
      const publicUrl = await uploadFileToStorage(accessToken, file);
      setImages((prev) => [...prev, publicUrl]);
      toast.success("Đã tải ảnh lên storage");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Tải ảnh thất bại";
      toast.error(msg);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        brandName: brandName.trim() || undefined,
        description: description.trim() || undefined,
        condition: "NEW" as const,
        images,
        weightKg: Number(weightKg),
        lengthCm: Number(lengthCm),
        widthCm: Number(widthCm),
        heightCm: Number(heightCm),
        publishToWeb,
        variants: variants.map((v) => ({
          sku: v.sku.trim(),
          title: v.title.trim(),
          price: Number(v.price),
          stock: Number(v.stock),
        })),
      };

      if (editingId) {
        await updateProduct(accessToken, editingId, payload);
        toast.success("Đã cập nhật sản phẩm");
      } else {
        await createProduct(accessToken, payload);
        toast.success("Đã tạo sản phẩm mới");
      }
      setDialogOpen(false);
      await loadProducts(search);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Lưu sản phẩm thất bại";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!accessToken) return;
    try {
      await deleteProduct(accessToken, id);
      toast.success("Đã xóa sản phẩm");
      await loadProducts(search);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Xóa sản phẩm thất bại";
      toast.error(msg);
    }
  }

  function updateVariantField(
    index: number,
    field: keyof ProductVariant,
    value: string | number,
  ) {
    setVariants((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  }

  return (
    <DashboardShell title="Sản phẩm gốc (Canonical Catalog)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadProducts(search);
          }}
          className="flex items-center gap-2"
        >
          <Input
            placeholder="Tìm tên, hãng, SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
          <Button type="submit" variant="outline">
            <SearchIcon data-icon="inline-start" />
            Tìm
          </Button>
        </form>

        <Button onClick={openCreateDialog}>
          <PlusIcon data-icon="inline-start" />
          Thêm sản phẩm
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Danh sách sản phẩm</CardTitle>
          <CardDescription>
            Nguồn dữ liệu gốc dùng chung cho td-web, Shopee và TikTok Shop.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : products.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Chưa có sản phẩm nào. Nhấn &quot;Thêm sản phẩm&quot; để tạo mới.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead>Biến thể (SKU)</TableHead>
                  <TableHead>Tổng tồn</TableHead>
                  <TableHead>td-web</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const totalStock = (product.variants ?? []).reduce(
                    (acc, v) => acc + Number(v.stock || 0),
                    0,
                  );
                  return (
                    <TableRow key={product.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{product.name}</span>
                          {product.brandName ? (
                            <span className="text-xs text-muted-foreground">
                              {product.brandName}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>{product.variants?.length ?? 0}</TableCell>
                      <TableCell>{totalStock}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            product.publishToWeb ? "default" : "secondary"
                          }
                        >
                          {product.publishToWeb ? "Hiển thị" : "Ẩn"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditDialog(product)}
                          >
                            <PencilIcon />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDelete(product.id)}
                          >
                            <Trash2Icon />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Chỉnh sửa sản phẩm" : "Tạo sản phẩm mới"}
            </DialogTitle>
            <DialogDescription>
              Nhập thông tin chuẩn để đồng bộ sang td-web và các sàn TMĐT.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="prod-name">Tên sản phẩm</FieldLabel>
                <Input
                  id="prod-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nồi chiên không dầu 5L"
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="prod-brand">Thương hiệu</FieldLabel>
                <Input
                  id="prod-brand"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Philips / No Brand"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="prod-desc">Mô tả</FieldLabel>
                <Textarea
                  id="prod-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </Field>

              <div className="grid grid-cols-4 gap-2">
                <Field>
                  <FieldLabel htmlFor="prod-weight">Nặng (kg)</FieldLabel>
                  <Input
                    id="prod-weight"
                    type="number"
                    step="0.1"
                    min="0.01"
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value))}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="prod-l">Dài (cm)</FieldLabel>
                  <Input
                    id="prod-l"
                    type="number"
                    min="1"
                    value={lengthCm}
                    onChange={(e) => setLengthCm(Number(e.target.value))}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="prod-w">Rộng (cm)</FieldLabel>
                  <Input
                    id="prod-w"
                    type="number"
                    min="1"
                    value={widthCm}
                    onChange={(e) => setWidthCm(Number(e.target.value))}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="prod-h">Cao (cm)</FieldLabel>
                  <Input
                    id="prod-h"
                    type="number"
                    min="1"
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value))}
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="prod-image">Ảnh sản phẩm (R2/S3)</FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="prod-image"
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={handleImageUpload}
                  />
                  <Button type="button" variant="outline" disabled={uploading}>
                    <UploadIcon data-icon="inline-start" />
                    {uploading ? "Đang tải..." : "R2"}
                  </Button>
                </div>
                {images.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {images.map((url, idx) => (
                      <Badge key={`${url}-${idx}`} variant="secondary">
                        Ảnh #{idx + 1}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </Field>

              <Field className="flex flex-row items-center justify-between">
                <FieldLabel htmlFor="prod-web">
                  Hiển thị lên td-web (publish_to_web)
                </FieldLabel>
                <Switch
                  id="prod-web"
                  checked={publishToWeb}
                  onCheckedChange={setPublishToWeb}
                />
              </Field>
            </FieldGroup>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Biến thể (SKU)</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setVariants((prev) => [...prev, { ...EMPTY_VARIANT }])
                  }
                >
                  <PlusIcon data-icon="inline-start" />
                  Thêm SKU
                </Button>
              </div>

              {variants.map((variant, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-2"
                >
                  <Input
                    className="col-span-3"
                    placeholder="SKU"
                    value={variant.sku}
                    onChange={(e) =>
                      updateVariantField(idx, "sku", e.target.value)
                    }
                    required
                  />
                  <Input
                    className="col-span-4"
                    placeholder="Tên biến thể"
                    value={variant.title}
                    onChange={(e) =>
                      updateVariantField(idx, "title", e.target.value)
                    }
                    required
                  />
                  <Input
                    className="col-span-3"
                    type="number"
                    min="0"
                    placeholder="Giá"
                    value={variant.price}
                    onChange={(e) =>
                      updateVariantField(idx, "price", Number(e.target.value))
                    }
                    required
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min="0"
                    placeholder="Tồn"
                    value={variant.stock}
                    onChange={(e) =>
                      updateVariantField(idx, "stock", Number(e.target.value))
                    }
                    required
                  />
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Đang lưu..." : "Lưu sản phẩm"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
