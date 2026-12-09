"use client";

import React, { useCallback, useMemo } from "react";
import {
  Background,
  Controls,
  Edge,
  Handle,
  Node,
  NodeProps,
  Position,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  BotIcon,
  CheckCircle2Icon,
  FilmIcon,
  FileInputIcon,
  SparklesIcon,
  StoreIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type SkillNodeId =
  | "product-direction"
  | "shopee-tiktok-seo"
  | "hyperframes-script";

interface SkillNodeData extends Record<string, unknown> {
  label: string;
  description: string;
  kind: "input" | "skill" | "output";
  skillId?: SkillNodeId;
  active?: boolean;
  onToggle?: (skillId: SkillNodeId) => void;
}

function FlowCardNode({ data }: NodeProps<Node<SkillNodeData>>) {
  const isSkill = data.kind === "skill" && data.skillId;
  const Icon =
    data.kind === "input"
      ? FileInputIcon
      : data.kind === "output"
        ? BotIcon
        : data.skillId === "hyperframes-script"
          ? FilmIcon
          : data.skillId === "shopee-tiktok-seo"
            ? StoreIcon
            : SparklesIcon;

  return (
    <div
      onClick={() => {
        if (isSkill && data.skillId && data.onToggle) {
          data.onToggle(data.skillId);
        }
      }}
      className={`w-56 rounded-lg border bg-card p-3 shadow-sm transition-all ${
        isSkill ? "cursor-pointer hover:border-primary" : ""
      } ${
        data.active
          ? "border-primary ring-2 ring-primary/20"
          : "border-border opacity-80"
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
        {isSkill && (
          <Badge
            variant={data.active ? "default" : "outline"}
            className="text-[10px]"
          >
            {data.active ? "Đang bật" : "Tắt"}
          </Badge>
        )}
        {data.kind === "output" && (
          <CheckCircle2Icon className="size-3.5 text-primary" />
        )}
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
        {data.description}
      </p>
      {data.kind !== "output" && (
        <Handle type="source" position={Position.Right} className="bg-primary!" />
      )}
    </div>
  );
}

const nodeTypes = {
  flowCard: FlowCardNode,
};

export function AiSkillFlow({
  selectedSkills,
  onToggleSkill,
  hasDraft,
}: {
  selectedSkills: SkillNodeId[];
  onToggleSkill: (skillId: SkillNodeId) => void;
  hasDraft: boolean;
}) {
  const handleToggle = useCallback(
    (skillId: SkillNodeId) => {
      onToggleSkill(skillId);
    },
    [onToggleSkill],
  );

  const nodes = useMemo<Node<SkillNodeData>[]>(
    () => [
      {
        id: "input",
        type: "flowCard",
        position: { x: 20, y: 120 },
        data: {
          label: "Nguồn đầu vào",
          description: "Ảnh sản phẩm, link tham chiếu hoặc mô tả thô",
          kind: "input",
          active: true,
        },
      },
      {
        id: "skill-product-direction",
        type: "flowCard",
        position: { x: 290, y: 15 },
        data: {
          label: "product-direction",
          description: "Định hướng khách hàng mục tiêu, USP, Hooks & CTA",
          kind: "skill",
          skillId: "product-direction",
          active: selectedSkills.includes("product-direction"),
          onToggle: handleToggle,
        },
      },
      {
        id: "skill-shopee-tiktok-seo",
        type: "flowCard",
        position: { x: 290, y: 125 },
        data: {
          label: "shopee-tiktok-seo",
          description: "Tối ưu tên chuẩn SEO sàn & gợi ý thuộc tính ngành hàng",
          kind: "skill",
          skillId: "shopee-tiktok-seo",
          active: selectedSkills.includes("shopee-tiktok-seo"),
          onToggle: handleToggle,
        },
      },
      {
        id: "skill-hyperframes-script",
        type: "flowCard",
        position: { x: 290, y: 235 },
        data: {
          label: "hyperframes-script",
          description: "Sinh kịch bản 3 cảnh (9:16) cho YouTube Shorts & Reels",
          kind: "skill",
          skillId: "hyperframes-script",
          active: selectedSkills.includes("hyperframes-script"),
          onToggle: handleToggle,
        },
      },
      {
        id: "output",
        type: "flowCard",
        position: { x: 570, y: 120 },
        data: {
          label: hasDraft ? "ProductContext (Đã tạo)" : "ProductContext Store",
          description:
            "Tự động điền vào CanonicalProduct, Shopee/TikTok payload & Video",
          kind: "output",
          active: hasDraft,
        },
      },
    ],
    [selectedSkills, handleToggle, hasDraft],
  );

  const edges = useMemo<Edge[]>(() => {
    const isDir = selectedSkills.includes("product-direction");
    const isSeo = selectedSkills.includes("shopee-tiktok-seo");
    const isVideo = selectedSkills.includes("hyperframes-script");

    return [
      {
        id: "e-in-dir",
        source: "input",
        target: "skill-product-direction",
        animated: isDir,
      },
      {
        id: "e-in-seo",
        source: "input",
        target: "skill-shopee-tiktok-seo",
        animated: isSeo,
      },
      {
        id: "e-in-vid",
        source: "input",
        target: "skill-hyperframes-script",
        animated: isVideo,
      },
      {
        id: "e-dir-out",
        source: "skill-product-direction",
        target: "output",
        animated: isDir,
      },
      {
        id: "e-seo-out",
        source: "skill-shopee-tiktok-seo",
        target: "output",
        animated: isSeo,
      },
      {
        id: "e-vid-out",
        source: "skill-hyperframes-script",
        target: "output",
        animated: isVideo,
      },
    ];
  }, [selectedSkills]);

  return (
    <div className="h-[370px] w-full overflow-hidden rounded-lg border bg-muted/15">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={16} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
