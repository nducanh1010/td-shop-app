"use client";

import React, { useEffect, useState } from "react";
import { BotIcon, SendIcon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  fetchAiRecipes,
  generateAiProductDraft,
  ProductDirectionDraft,
  streamAiChat,
} from "@/lib/ai-agent-api";
import { ApiClientError } from "@/lib/api";

export function AiProductDrawer({
  productId,
  onApplyDraft,
}: {
  productId?: number;
  onApplyDraft?: (draft: ProductDirectionDraft) => void;
}) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [imageDataUrls, setImageDataUrls] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);
  const [streaming, setStreaming] = useState(false);
  const [lastDraft, setLastDraft] = useState<ProductDirectionDraft | null>(null);
  const { data: recipes = [] } = useSWR("ai-recipes", fetchAiRecipes);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>("");

  useEffect(() => {
    if (!selectedRecipeId && recipes.length > 0) {
      const def = recipes.find((r) => r.isDefault) ?? recipes[0];
      if (def) setSelectedRecipeId(String(def.id));
    }
  }, [recipes, selectedRecipeId]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUrls((prev) => [...prev, reader.result as string]);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }

  async function handleGenerateDraft(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!prompt.trim()) return;
    setGenerating(true);
    try {
      const activeRecipe = recipes.find(
        (r) => String(r.id) === selectedRecipeId,
      );
      const res = await generateAiProductDraft({
        productId,
        prompt: prompt.trim(),
        images: imageDataUrls.length ? imageDataUrls : undefined,
        urls: linkUrl.trim() ? [linkUrl.trim()] : undefined,
        skills: activeRecipe?.selectedSkills,
        enableVideo: activeRecipe?.enableVideo,
      });

      const blockedLink = res.linkResults.find(
        (l) => l.source === "competitor_blocked" || l.source === "fetch_failed",
      );
      if (blockedLink?.message) {
        toast.warning(blockedLink.message);
      }

      setLastDraft(res.output);
      toast.success("AI đã tạo ProductContext & bản nháp sản phẩm");
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "AI tạo nháp thất bại";
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  }

  async function handleSendChat() {
    if (!chatInput.trim() || streaming) return;
    const nextMessages: Array<{ role: "user" | "assistant"; content: string }> = [
      ...chatMessages,
      { role: "user", content: chatInput.trim() },
    ];
    setChatMessages([...nextMessages, { role: "assistant", content: "" }]);
    setChatInput("");
    setStreaming(true);

    try {
      await streamAiChat(
        nextMessages,
        (chunk) => {
          setChatMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last && last.role === "assistant") {
              copy[copy.length - 1] = {
                ...last,
                content: last.content + chunk,
              };
            }
            return copy;
          });
        },
        productId,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Chat stream lỗi");
    } finally {
      setStreaming(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button type="button" variant="outline" size="sm">
            <SparklesIcon data-icon="inline-start" />
            AI Điền nhanh
          </Button>
        }
      />
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <BotIcon className="text-primary" />
            <span>AI Product Agent (product-direction)</span>
          </SheetTitle>
          <SheetDescription>
            Thả ảnh, link hoặc mô tả ngắn để AI chốt ProductContext và điền sẵn
            thông tin sản phẩm.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 flex flex-col gap-6 px-4 pb-6">
          <form onSubmit={handleGenerateDraft} className="flex flex-col gap-3">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="ai-recipe-select">
                  Recipe đã lưu (tùy chọn)
                </FieldLabel>
                <select
                  id="ai-recipe-select"
                  value={selectedRecipeId}
                  onChange={(e) => setSelectedRecipeId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="">-- Mặc định (product-direction) --</option>
                  {recipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} {r.isDefault ? "(Mặc định)" : ""}
                    </option>
                  ))}
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="ai-prompt">Mô tả ngắn / Tên sản phẩm</FieldLabel>
                <Textarea
                  id="ai-prompt"
                  rows={3}
                  placeholder="Ví dụ: Nồi chiên không dầu 5L công suất 1500W, lòng nồi chống dính..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ai-link">Link tham khảo (tùy chọn)</FieldLabel>
                <Input
                  id="ai-link"
                  type="url"
                  placeholder="https://..."
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ai-img">Ảnh sản phẩm (Vision)</FieldLabel>
                <Input
                  id="ai-img"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                />
                {imageDataUrls.length > 0 ? (
                  <div className="flex gap-2 pt-1">
                    <Badge variant="secondary">
                      {imageDataUrls.length} ảnh đã nạp
                    </Badge>
                  </div>
                ) : null}
              </Field>
            </FieldGroup>

            <Button type="submit" disabled={generating}>
              <SparklesIcon data-icon="inline-start" />
              {generating ? "Đang phân tích..." : "Sinh ProductContext & Draft"}
            </Button>
          </form>

          {lastDraft ? (
            <div className="flex flex-col gap-2 rounded-lg border bg-card p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">
                  {lastDraft.productDraft.name}
                </span>
                <Badge>product-direction</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {lastDraft.productContext.summaryMarkdown}
              </p>
              {onApplyDraft ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onApplyDraft(lastDraft);
                    setOpen(false);
                    toast.success("Đã điền thông tin vào form sản phẩm");
                  }}
                >
                  Áp dụng vào Form Sản phẩm
                </Button>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-2 border-t pt-4">
            <span className="text-xs font-semibold uppercase text-muted-foreground">
              Chat hỏi đáp nhanh (SSE)
            </span>
            <div className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-md border p-2 text-sm">
              {chatMessages.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  Hỏi AI để tinh chỉnh USP, đối tượng khách hàng hoặc biến thể...
                </span>
              ) : (
                chatMessages.map((m, i) => (
                  <div key={i} className="flex flex-col gap-0.5">
                    <span className="text-xs font-semibold">
                      {m.role === "user" ? "Bạn" : "AI Agent"}
                    </span>
                    <span className="whitespace-pre-wrap text-xs">
                      {m.content}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Nhắn với AI Agent..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleSendChat();
                  }
                }}
              />
              <Button
                type="button"
                size="sm"
                disabled={streaming}
                onClick={handleSendChat}
              >
                <SendIcon />
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
