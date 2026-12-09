"use client";

import React, { useCallback, useRef } from "react";
import {
  addEdge,
  Background,
  Connection,
  Controls,
  Edge,
  Handle,
  Node,
  NodeProps,
  OnEdgesChange,
  OnNodesChange,
  Position,
  ReactFlow,
  ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  BotIcon,
  CheckCircle2Icon,
  FilmIcon,
  FileInputIcon,
  GripVerticalIcon,
  InfoIcon,
  Loader2Icon,
  SparklesIcon,
  StoreIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type SkillNodeId =
  | "product-direction"
  | "shopee-tiktok-seo"
  | "hyperframes-script"
  | "cro-marketing";

export type StepStatus = "idle" | "loading" | "done";

export interface RecipeNodeData extends Record<string, unknown> {
  label: string;
  description: string;
  kind: "input" | "info" | "scenario" | "skill" | "output";
  skillId?: SkillNodeId;
  stepStatus?: StepStatus;
  enableVideo?: boolean;
  previewText?: string;
  onToggleVideo?: () => void;
}

export const PALETTE_SKILLS: Array<{
  skillId: SkillNodeId;
  label: string;
  description: string;
}> = [
  {
    skillId: "product-direction",
    label: "product-direction",
    description: "Phân tích USP, khách hàng mục tiêu & hooks",
  },
  {
    skillId: "shopee-tiktok-seo",
    label: "shopee-tiktok-seo",
    description: "Tối ưu tên chuẩn SEO sàn & ngành hàng",
  },
  {
    skillId: "hyperframes-script",
    label: "hyperframes-script",
    description: "Sinh kịch bản 3 cảnh cho video Shorts/Reels",
  },
  {
    skillId: "cro-marketing",
    label: "cro-marketing",
    description: "Tối ưu tỷ lệ chuyển đổi & lời kêu gọi CTA",
  },
];

function RecipeFlowNode({ data }: NodeProps<Node<RecipeNodeData>>) {
  const Icon =
    data.kind === "input"
      ? FileInputIcon
      : data.kind === "info"
        ? InfoIcon
        : data.kind === "output"
          ? BotIcon
          : data.kind === "scenario"
            ? StoreIcon
            : SparklesIcon;

  const isLoading = data.stepStatus === "loading";
  const isDone = data.stepStatus === "done";

  return (
    <div
      className={`w-60 rounded-lg border bg-card p-3 shadow-sm transition-all ${
        isLoading
          ? "border-primary ring-2 ring-primary/30"
          : isDone
            ? "border-emerald-500/70 ring-1 ring-emerald-500/20"
            : "border-border"
      }`}
    >
      {data.kind !== "input" && (
        <Handle type="target" position={Position.Left} className="bg-primary!" />
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <Icon className="size-3.5 text-primary" />
          <span>{data.label}</span>
        </div>
        {isLoading && (
          <Badge variant="secondary" className="gap-1 text-[10px]">
            <Loader2Icon className="size-2.5 animate-spin" />
            Đang chạy
          </Badge>
        )}
        {isDone && (
          <Badge className="gap-1 bg-emerald-600 text-[10px]">
            <CheckCircle2Icon className="size-2.5" />
            Xong
          </Badge>
        )}
      </div>

      <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
        {data.previewText || data.description}
      </p>

      {data.kind === "scenario" && data.onToggleVideo && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            data.onToggleVideo?.();
          }}
          className={`mt-2 flex w-full items-center justify-between rounded border px-2 py-1 text-[11px] transition-colors ${
            data.enableVideo
              ? "border-primary bg-primary/10 font-medium text-primary"
              : "border-border text-muted-foreground hover:bg-muted"
          }`}
        >
          <span className="flex items-center gap-1">
            <FilmIcon className="size-3" />
            Enable Video Script
          </span>
          <span>{data.enableVideo ? "ON" : "OFF"}</span>
        </button>
      )}

      {data.kind !== "output" && (
        <Handle type="source" position={Position.Right} className="bg-primary!" />
      )}
    </div>
  );
}

const nodeTypes = {
  recipeNode: RecipeFlowNode,
};

export function createDefaultRecipeGraph(enableVideo = false): {
  nodes: Node<RecipeNodeData>[];
  edges: Edge[];
} {
  return {
    nodes: [
      {
        id: "node-input",
        type: "recipeNode",
        position: { x: 20, y: 120 },
        data: {
          label: "1. Đầu vào",
          description: "Copy hoặc dán link vào đây để tạo kịch bản",
          kind: "input",
          stepStatus: "idle",
        },
      },
      {
        id: "node-info",
        type: "recipeNode",
        position: { x: 300, y: 120 },
        data: {
          label: "2. Node Info",
          description: "Trích xuất tên, mô tả & phân loại sản phẩm",
          kind: "info",
          stepStatus: "idle",
        },
      },
      {
        id: "node-scenario",
        type: "recipeNode",
        position: { x: 580, y: 120 },
        data: {
          label: "3. Node Scenario",
          description: "Chọn kịch bản đề xuất phù hợp + bật/tắt Video",
          kind: "scenario",
          stepStatus: "idle",
          enableVideo,
        },
      },
      {
        id: "node-output",
        type: "recipeNode",
        position: { x: 860, y: 120 },
        data: {
          label: "4. Output & Fill",
          description: "Tạo ProductContext, kịch bản & điền vào Tạo sản phẩm",
          kind: "output",
          stepStatus: "idle",
        },
      },
    ],
    edges: [
      { id: "e-1-2", source: "node-input", target: "node-info", animated: true },
      {
        id: "e-2-3",
        source: "node-info",
        target: "node-scenario",
        animated: true,
      },
      {
        id: "e-3-4",
        source: "node-scenario",
        target: "node-output",
        animated: true,
      },
    ],
  };
}

export function AiSkillFlow({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  setEdges,
  onDropSkillNode,
}: {
  nodes: Node<RecipeNodeData>[];
  edges: Edge[];
  onNodesChange: OnNodesChange<Node<RecipeNodeData>>;
  onEdgesChange: OnEdgesChange<Edge>;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  onDropSkillNode: (
    skill: (typeof PALETTE_SKILLS)[number],
    position: { x: number; y: number },
  ) => void;
}) {
  const rfInstance = useRef<ReactFlowInstance<Node<RecipeNodeData>, Edge> | null>(
    null,
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => addEdge({ ...connection, animated: true }, eds));
    },
    [setEdges],
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const raw = event.dataTransfer.getData("application/td-skill");
      if (!raw || !rfInstance.current) return;
      const skill = JSON.parse(raw) as (typeof PALETTE_SKILLS)[number];
      const position = rfInstance.current.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      onDropSkillNode(skill, position);
    },
    [onDropSkillNode],
  );

  return (
    <div className="grid gap-4 lg:grid-cols-4">
      <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
        <div className="text-xs font-semibold uppercase text-muted-foreground">
          Kéo thả Skill vào Canvas
        </div>
        <div className="space-y-2">
          {PALETTE_SKILLS.map((skill) => (
            <div
              key={skill.skillId}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(
                  "application/td-skill",
                  JSON.stringify(skill),
                );
                e.dataTransfer.effectAllowed = "move";
              }}
              className="flex cursor-grab items-start gap-2 rounded-md border bg-card p-2 text-xs shadow-xs transition-colors hover:border-primary active:cursor-grabbing"
            >
              <GripVerticalIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <div>
                <div className="font-semibold">{skill.label}</div>
                <div className="text-[11px] text-muted-foreground">
                  {skill.description}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="h-[400px] w-full overflow-hidden rounded-lg border bg-muted/15 lg:col-span-3">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onInit={(instance) => {
            rfInstance.current = instance;
          }}
          onDragOver={onDragOver}
          onDrop={onDrop}
          nodeTypes={nodeTypes}
          fitView
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={16} size={1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  );
}
