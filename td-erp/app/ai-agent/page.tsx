"use client";

import React, { useState } from "react";
import { SendIcon, SparklesIcon, WorkflowIcon } from "lucide-react";
import { toast } from "sonner";
import { AiProductDrawer } from "@/components/ai-product-drawer";
import { AiSkillFlow, SkillNodeId } from "@/components/ai-skill-flow";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  generateAiProductDraft,
  ProductDirectionDraft,
  streamAiChat,
} from "@/lib/ai-agent-api";
import { ApiClientError } from "@/lib/api";

export default function AiAgentPage() {
  const [selectedSkills, setSelectedSkills] = useState<SkillNodeId[]>([
    "product-direction",
    "shopee-tiktok-seo",
  ]);
  const [prompt, setPrompt] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [generating, setGenerating] = useState(false);
  const [draft, setDraft] = useState<ProductDirectionDraft | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);

  function handleToggleSkill(skillId: SkillNodeId) {
    setSelectedSkills((prev) => {
      if (prev.includes(skillId)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== skillId);
      }
      return [...prev, skillId];
    });
  }

  async function handleRunFlow(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!prompt.trim()) {
      toast.error("Vui lòng nhập mô tả sản phẩm");
      return;
    }

    setGenerating(true);
    try {
      const skillHeader = `[Active Skills: ${selectedSkills.join(", ")}]`;
      const res = await generateAiProductDraft({
        prompt: `${skillHeader}\n${prompt.trim()}`,
        urls: linkUrl.trim() ? [linkUrl.trim()] : undefined,
      });
      setDraft(res.output);
      toast.success("Đã chạy Skill Flow & tạo ProductContext");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Chạy AI Flow thất bại",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSendChat() {
    if (!chatInput.trim() || streaming) return;
    const text = chatInput.trim();
    const nextHistory = [...messages, { role: "user" as const, content: text }];
    setMessages([...nextHistory, { role: "assistant", content: "" }]);
    setChatInput("");
    setStreaming(true);

    try {
      await streamAiChat(
        [
          {
            role: "user",
            content: `[Skills: ${selectedSkills.join(", ")}] ${text}`,
          },
        ],
        (chunk) => {
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last?.role === "assistant") {
              updated[updated.length - 1] = {
                ...last,
                content: last.content + chunk,
              };
            }
            return updated;
          });
        },
      );
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Lỗi stream AI chat",
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <DashboardShell title="AI Product Agent & Skill Flow">
      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <WorkflowIcon className="size-5 text-primary" />
                Skill Pipeline (React Flow)
              </CardTitle>
              <CardDescription>
                Nhấp vào từng Skill node để bật/tắt kỹ năng đưa vào ngữ cảnh AI
                trước khi sinh ProductContext.
              </CardDescription>
            </div>
            <AiProductDrawer onApplyDraft={(d) => setDraft(d)} />
          </CardHeader>
          <CardContent className="space-y-4">
            <AiSkillFlow
              selectedSkills={selectedSkills}
              onToggleSkill={handleToggleSkill}
              hasDraft={Boolean(draft)}
            />

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground">Skills đang bật:</span>
              {selectedSkills.map((s) => (
                <Badge key={s} variant="secondary">
                  {s}
                </Badge>
              ))}
            </div>

            {draft && (
              <div className="rounded-md border bg-muted/25 p-4 text-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{draft.productDraft.name}</span>
                  <Badge>ProductContext Ready</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {draft.productDraft.description}
                </p>
                <div className="text-xs">
                  <span className="font-medium">USP:</span>{" "}
                  {draft.productContext.usp.join(" · ") || "—"}
                </div>
                <div className="text-xs">
                  <span className="font-medium">Target Audience:</span>{" "}
                  {draft.productContext.targetAudience || "—"}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SparklesIcon className="size-5 text-primary" />
              Thực thi &amp; Chat với Agent
            </CardTitle>
            <CardDescription>
              Nhập mô tả hoặc link sản phẩm để chạy chuỗi Skill đã chọn.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleRunFlow} className="space-y-3">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="flow-prompt">
                    Mô tả sản phẩm / yêu cầu
                  </FieldLabel>
                  <Textarea
                    id="flow-prompt"
                    rows={3}
                    placeholder="Ví dụ: Nồi chiên không dầu 6L cảm ứng, chống dính ceramic..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="flow-url">
                    Link tham khảo (tùy chọn)
                  </FieldLabel>
                  <Input
                    id="flow-url"
                    placeholder="https://..."
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                  />
                </Field>
              </FieldGroup>
              <Button type="submit" className="w-full" disabled={generating}>
                <SparklesIcon className="mr-2 size-4" />
                {generating ? "Đang chạy Skill Flow..." : "Chạy Skill Pipeline"}
              </Button>
            </form>

            <div className="space-y-2 border-t pt-4">
              <div className="text-xs font-semibold uppercase text-muted-foreground">
                Hội thoại tinh chỉnh nhanh
              </div>
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-md border bg-muted/20 p-3 text-xs">
                {messages.length === 0 ? (
                  <p className="text-muted-foreground">
                    Hỏi AI để tinh chỉnh hook, tiêu đề Shopee hoặc kịch bản
                    Shorts...
                  </p>
                ) : (
                  messages.map((m, idx) => (
                    <div
                      key={idx}
                      className={
                        m.role === "user"
                          ? "font-medium text-foreground"
                          : "text-muted-foreground whitespace-pre-wrap"
                      }
                    >
                      <span className="mr-1 uppercase text-[10px] text-primary">
                        {m.role}:
                      </span>
                      {m.content}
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
                  size="icon"
                  onClick={handleSendChat}
                  disabled={streaming}
                >
                  <SendIcon className="size-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
