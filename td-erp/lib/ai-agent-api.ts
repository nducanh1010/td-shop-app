import { apiFetch, fetchWithInterceptors } from "@/lib/api";

export interface ProductDirectionDraft {
  productContext: {
    targetAudience: string;
    usp: string[];
    tone: string;
    summaryMarkdown: string;
    suggestedCategoryKeyword: string;
  };
  productDraft: {
    name: string;
    brandName?: string;
    description: string;
    weightKg: number;
    lengthCm: number;
    widthCm: number;
    heightCm: number;
    variants: Array<{
      sku: string;
      title: string;
      price: number;
      stock: number;
    }>;
  };
  clarifyingQuestions?: string[];
}

export interface VideoScriptOutput {
  aspectRatio: string;
  hook: string;
  scenes: Array<{ index: number; durationSec: number; text: string }>;
}

export interface GenerateDraftResponse {
  skill: string;
  skillsApplied?: string[];
  linkResults: Array<{
    url: string;
    source: string;
    title?: string;
    message?: string;
  }>;
  output: ProductDirectionDraft;
  videoScript?: VideoScriptOutput | null;
  savedToProductId: number | null;
}

export interface AiRecipe {
  id: number;
  name: string;
  description: string | null;
  nodes: Array<Record<string, unknown>>;
  edges: Array<Record<string, unknown>>;
  selectedSkills: string[];
  enableVideo: boolean;
  isDefault: boolean;
  createdAt: string;
}

export function generateAiProductDraft(payload: {
  productId?: number;
  prompt: string;
  images?: string[];
  urls?: string[];
  skills?: string[];
  enableVideo?: boolean;
}): Promise<GenerateDraftResponse> {
  return apiFetch<GenerateDraftResponse>("/ai-agent/generate-draft", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchAiRecipes(): Promise<AiRecipe[]> {
  return apiFetch<AiRecipe[]>("/ai-agent/recipes");
}

export function createAiRecipe(payload: {
  name: string;
  description?: string;
  nodes: Array<Record<string, unknown>>;
  edges: Array<Record<string, unknown>>;
  selectedSkills: string[];
  enableVideo: boolean;
  isDefault?: boolean;
}): Promise<AiRecipe> {
  return apiFetch<AiRecipe>("/ai-agent/recipes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAiRecipe(
  id: number,
  payload: Partial<{
    name: string;
    description: string;
    nodes: Array<Record<string, unknown>>;
    edges: Array<Record<string, unknown>>;
    selectedSkills: string[];
    enableVideo: boolean;
    isDefault: boolean;
  }>,
): Promise<AiRecipe> {
  return apiFetch<AiRecipe>(`/ai-agent/recipes/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteAiRecipe(id: number) {
  return apiFetch<{ deleted: boolean; id: number }>(`/ai-agent/recipes/${id}`, {
    method: "DELETE",
  });
}

export async function streamAiChat(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  onChunk: (text: string) => void,
  productId?: number,
): Promise<void> {
  const res = await fetchWithInterceptors("/ai-agent/chat", {
    method: "POST",
    body: JSON.stringify({ messages, productId }),
  });

  if (!res.ok || !res.body) {
    throw new Error(`AI chat failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.replace(/^data:\s*/, "").trim();
      if (!trimmed || trimmed === "[DONE]") continue;
      try {
        onChunk(JSON.parse(trimmed) as string);
      } catch {
        onChunk(trimmed);
      }
    }
  }
}
