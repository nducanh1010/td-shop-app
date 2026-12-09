"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Edge, Node, useEdgesState, useNodesState } from "@xyflow/react";
import {
  ArrowRightIcon,
  BookmarkPlusIcon,
  FilmIcon,
  ImagePlusIcon,
  PlayIcon,
  RotateCcwIcon,
  SparklesIcon,
  StarIcon,
  WorkflowIcon,
} from "lucide-react";
import { toast } from "sonner";
import useSWR from "swr";
import { AiProductDrawer } from "@/components/ai-product-drawer";
import {
  AiSkillFlow,
  createDefaultRecipeGraph,
  PALETTE_SKILLS,
  RecipeNodeData,
  SkillNodeId,
  StepStatus,
} from "@/components/ai-skill-flow";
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
import { Input } from "@/components/ui/input";
import {
  AiRecipe,
  createAiRecipe,
  fetchAiRecipes,
  generateAiProductDraft,
  ProductDirectionDraft,
  updateAiRecipe,
  VideoScriptOutput,
} from "@/lib/ai-agent-api";
import { ApiClientError } from "@/lib/api";

export default function AiAgentPage() {
  const router = useRouter();
  const { data: recipes = [], mutate: mutateRecipes } = useSWR(
    "ai-recipes",
    fetchAiRecipes,
  );

  const initialGraph = createDefaultRecipeGraph(false);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<RecipeNodeData>>(
    initialGraph.nodes,
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(
    initialGraph.edges,
  );

  const [selectedSkills, setSelectedSkills] = useState<SkillNodeId[]>([
    "product-direction",
    "shopee-tiktok-seo",
  ]);
  const [enableVideo, setEnableVideo] = useState(false);
  const [linkOrPrompt, setLinkOrPrompt] = useState("");
  const [imageDataUrls, setImageDataUrls] = useState<string[]>([]);
  const [running, setRunning] = useState(false);

  const [selectedRecipeId, setSelectedRecipeId] = useState<string>("");
  const [recipeName, setRecipeName] = useState("");
  const [savingRecipe, setSavingRecipe] = useState(false);

  const [draft, setDraft] = useState<ProductDirectionDraft | null>(null);
  const [videoScript, setVideoScript] = useState<VideoScriptOutput | null>(
    null,
  );

  const attachVideoToggle = useCallback(
    (nodeList: Node<RecipeNodeData>[], videoFlag: boolean) =>
      nodeList.map((n) =>
        n.data.kind === "scenario"
          ? {
              ...n,
              data: {
                ...n.data,
                enableVideo: videoFlag,
                onToggleVideo: () => {
                  setEnableVideo((prev) => !prev);
                },
              },
            }
          : n,
      ),
    [],
  );

  useEffect(() => {
    setNodes((prev) => attachVideoToggle(prev, enableVideo));
  }, [enableVideo, setNodes, attachVideoToggle]);

  useEffect(() => {
    if (!selectedRecipeId && recipes.length > 0) {
      const def = recipes.find((r) => r.isDefault) ?? recipes[0];
      if (def) {
        applyRecipeToCanvas(def);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipes]);

  function applyRecipeToCanvas(recipe: AiRecipe) {
    setSelectedRecipeId(String(recipe.id));
    setSelectedSkills(
      (recipe.selectedSkills as SkillNodeId[]) || ["product-direction"],
    );
    setEnableVideo(Boolean(recipe.enableVideo));
    const loadedNodes =
      recipe.nodes?.length > 0
        ? (recipe.nodes as unknown as Node<RecipeNodeData>[])
        : createDefaultRecipeGraph(recipe.enableVideo).nodes;
    const loadedEdges =
      recipe.edges?.length > 0
        ? (recipe.edges as unknown as Edge[])
        : createDefaultRecipeGraph(recipe.enableVideo).edges;

    setNodes(
      attachVideoToggle(
        loadedNodes.map((n) => ({
          ...n,
          data: { ...n.data, stepStatus: "idle", previewText: undefined },
        })),
        Boolean(recipe.enableVideo),
      ),
    );
    setEdges(loadedEdges);
  }

  function updateNodeStep(
    nodeId: string,
    stepStatus: StepStatus,
    previewText?: string,
  ) {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              data: {
                ...n.data,
                stepStatus,
                ...(previewText !== undefined ? { previewText } : {}),
              },
            }
          : n,
      ),
    );
  }

  function handleDropSkillNode(
    skill: (typeof PALETTE_SKILLS)[number],
    position: { x: number; y: number },
  ) {
    const newId = `skill-${skill.skillId}-${Date.now().toString(36)}`;
    const newNode: Node<RecipeNodeData> = {
      id: newId,
      type: "recipeNode",
      position,
      data: {
        label: skill.label,
        description: skill.description,
        kind: "skill",
        skillId: skill.skillId,
        stepStatus: "idle",
      },
    };
    setNodes((prev) => [...prev, newNode]);
    setEdges((prev) => [
      ...prev,
      {
        id: `e-info-${newId}`,
        source: "node-info",
        target: newId,
        animated: true,
      },
      {
        id: `e-${newId}-scen`,
        source: newId,
        target: "node-scenario",
        animated: true,
      },
    ]);
    setSelectedSkills((prev) =>
      prev.includes(skill.skillId) ? prev : [...prev, skill.skillId],
    );
    toast.success(`Đã thêm node skill "${skill.label}" vào Recipe`);
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUrls((prev) => [...prev, reader.result as string]);
        toast.success(`Đã đính kèm ảnh "${file.name}"`);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }

  async function handleRunProgressiveFlow(e: React.FormEvent) {
    e.preventDefault();
    const raw = linkOrPrompt.trim();
    if (!raw && imageDataUrls.length === 0) {
      toast.error("Vui lòng copy/dán link hoặc nhập mô tả sản phẩm");
      return;
    }

    const isUrl = /^https?:\/\//i.test(raw);
    setRunning(true);
    setDraft(null);
    setVideoScript(null);

    try {
      // Step 1: Input Node
      updateNodeStep("node-input", "loading", raw || "Đang đọc ảnh đầu vào...");
      await new Promise((r) => setTimeout(r, 250));
      updateNodeStep("node-input", "done", raw || `${imageDataUrls.length} ảnh`);

      // Step 2: Info Node
      updateNodeStep(
        "node-info",
        "loading",
        "Đang trích xuất thông tin sản phẩm...",
      );
      await new Promise((r) => setTimeout(r, 250));

      // Step 3: Scenario Node
      updateNodeStep("node-info", "done", "Đã nhận diện thông tin cơ bản");
      updateNodeStep(
        "node-scenario",
        "loading",
        `Đang áp dụng ${selectedSkills.join(", ")}...`,
      );

      const res = await generateAiProductDraft({
        prompt: raw || "Phân tích sản phẩm từ ảnh đính kèm",
        urls: isUrl ? [raw] : undefined,
        images: imageDataUrls.length ? imageDataUrls : undefined,
        skills: selectedSkills,
        enableVideo,
      });

      updateNodeStep(
        "node-info",
        "done",
        `${res.output.productDraft.name} (${res.output.productContext.suggestedCategoryKeyword})`,
      );
      updateNodeStep(
        "node-scenario",
        "done",
        enableVideo
          ? `Đã tạo kịch bản + Video Script (${selectedSkills.length} skills)`
          : `Đã tạo kịch bản (${selectedSkills.length} skills)`,
      );

      // Step 4: Output Node
      updateNodeStep(
        "node-output",
        "done",
        "Sẵn sàng điền vào popup Thêm sản phẩm",
      );
      setDraft(res.output);
      setVideoScript(res.videoScript ?? null);
      toast.success("Hoàn tất 3 bước Flow — sẵn sàng tạo sản phẩm!");
    } catch (err) {
      updateNodeStep("node-scenario", "idle");
      toast.error(
        err instanceof ApiClientError ? err.message : "Chạy AI Flow thất bại",
      );
    } finally {
      setRunning(false);
    }
  }

  async function handleSaveRecipe(asDefault = false) {
    const name =
      recipeName.trim() || `Recipe ${new Date().toLocaleDateString("vi-VN")}`;
    setSavingRecipe(true);
    try {
      const sanitizedNodes = nodes.map((n) => ({
        id: n.id,
        type: n.type,
        position: n.position,
        data: {
          label: n.data.label,
          description: n.data.description,
          kind: n.data.kind,
          skillId: n.data.skillId,
          enableVideo: n.data.enableVideo,
        },
      }));
      const saved = await createAiRecipe({
        name,
        nodes: sanitizedNodes,
        edges: edges.map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          animated: true,
        })),
        selectedSkills,
        enableVideo,
        isDefault: asDefault,
      });
      await mutateRecipes();
      setSelectedRecipeId(String(saved.id));
      setRecipeName("");
      toast.success(`Đã lưu Recipe "${saved.name}" vào database`);
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Lưu Recipe thất bại",
      );
    } finally {
      setSavingRecipe(false);
    }
  }

  async function handleSetDefaultRecipe() {
    if (!selectedRecipeId) return;
    try {
      await updateAiRecipe(Number(selectedRecipeId), { isDefault: true });
      await mutateRecipes();
      toast.success("Đã đặt làm Recipe mặc định");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Cập nhật thất bại",
      );
    }
  }

  function handleApplyToProducts() {
    if (!draft) return;
    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        "td_erp_ai_pending_draft",
        JSON.stringify({ draft, videoScript }),
      );
    }
    toast.success("Đã lưu nháp AI — chuyển sang trang Sản phẩm để xác nhận");
    router.push("/products?aiDraft=1");
  }

  return (
    <DashboardShell title="AI Product Agent & Drag-and-Drop Recipe">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <WorkflowIcon className="size-5 text-primary" />
              Copy hoặc dán link vào đây để tạo kịch bản
            </CardTitle>
            <CardDescription>
              Paste link/mô tả ở thanh trên hoặc kéo thả Skill node vào Canvas,
              sau đó lưu thành Recipe dùng lại cho các lần tạo sản phẩm sau.
            </CardDescription>
          </div>
          <AiProductDrawer onApplyDraft={(d) => setDraft(d)} />
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Input bar outside the React Flow canvas (Q5) */}
          <form
            onSubmit={handleRunProgressiveFlow}
            className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 p-3"
          >
            <Input
              value={linkOrPrompt}
              onChange={(e) => setLinkOrPrompt(e.target.value)}
              placeholder="Copy hoặc dán link vào đây để tạo kịch bản (VD: https://... hoặc mô tả nồi chiên 6L)..."
              className="min-w-64 flex-1"
            />
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
              <ImagePlusIcon className="size-4 text-primary" />
              <span>Ảnh ({imageDataUrls.length})</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
            <Button type="submit" disabled={running}>
              <PlayIcon className="mr-1.5 size-4" />
              {running ? "Đang chạy Flow..." : "Chạy Flow"}
            </Button>
          </form>

          {/* Recipe Management Bar (Q1 & Q6) */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-xs">
            <span className="font-semibold">Recipe đã lưu:</span>
            <select
              value={selectedRecipeId}
              onChange={(e) => {
                const found = recipes.find(
                  (r) => String(r.id) === e.target.value,
                );
                if (found) applyRecipeToCanvas(found);
              }}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="">-- Mặc định hệ thống --</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} {r.isDefault ? "(Mặc định)" : ""}
                </option>
              ))}
            </select>

            {selectedRecipeId && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSetDefaultRecipe}
              >
                <StarIcon className="mr-1 size-3.5" />
                Đặt mặc định
              </Button>
            )}

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Input
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="Tên Recipe mới..."
                className="h-8 w-44 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={savingRecipe}
                onClick={() => handleSaveRecipe(false)}
              >
                <BookmarkPlusIcon className="mr-1 size-3.5" />
                Lưu Recipe
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  const fresh = createDefaultRecipeGraph(false);
                  setNodes(attachVideoToggle(fresh.nodes, false));
                  setEdges(fresh.edges);
                  setSelectedRecipeId("");
                  setEnableVideo(false);
                }}
              >
                <RotateCcwIcon className="mr-1 size-3.5" />
                Reset
              </Button>
            </div>
          </div>

          {/* Drag-and-Drop React Flow Canvas */}
          <AiSkillFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            setEdges={setEdges}
            onDropSkillNode={handleDropSkillNode}
          />

          {/* Output & Video Script Preview + Fill to Add Product */}
          {draft && (
            <div className="grid gap-4 rounded-lg border bg-muted/20 p-4 md:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold">
                    <SparklesIcon className="size-4 text-primary" />
                    {draft.productDraft.name}
                  </div>
                  <Badge>ProductContext Ready</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {draft.productDraft.description}
                </p>
                <div className="text-xs">
                  <span className="font-medium">USP:</span>{" "}
                  {draft.productContext.usp.join(" · ")}
                </div>
                <div className="pt-2">
                  <Button size="sm" onClick={handleApplyToProducts}>
                    Áp dụng vào Tạo sản phẩm
                    <ArrowRightIcon className="ml-1.5 size-3.5" />
                  </Button>
                </div>
              </div>

              {videoScript && (
                <div className="space-y-2 rounded-md border bg-card p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="flex items-center gap-1.5">
                      <FilmIcon className="size-4 text-primary" />
                      Video Script ({videoScript.aspectRatio})
                    </span>
                    <Badge variant="outline">Enable Video ON</Badge>
                  </div>
                  <div className="font-medium text-primary">
                    Hook: {videoScript.hook}
                  </div>
                  <ul className="space-y-1 text-muted-foreground">
                    {videoScript.scenes.map((s) => (
                      <li key={s.index}>
                        • Cảnh {s.index} ({s.durationSec}s): {s.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
