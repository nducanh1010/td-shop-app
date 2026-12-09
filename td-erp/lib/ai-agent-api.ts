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

export interface GenerateDraftResponse {
  skill: string;
  linkResults: Array<{
    url: string;
    source: string;
    title?: string;
    message?: string;
  }>;
  output: ProductDirectionDraft;
  savedToProductId: number | null;
}

export function generateAiProductDraft(payload: {
  productId?: number;
  prompt: string;
  images?: string[];
  urls?: string[];
}): Promise<GenerateDraftResponse> {
  return apiFetch<GenerateDraftResponse>("/ai-agent/generate-draft", {
    method: "POST",
    body: JSON.stringify(payload),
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
