"use client";

import React from "react";
import {
  BotIcon,
  Link2Icon,
  PackageIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";

const ROADMAP_CARDS = [
  {
    title: "td-api Core & Auth",
    description: "NestJS v12, Exception Filter, Rate Limiting, JWT/RBAC",
    status: "Active",
    icon: ShieldCheckIcon,
  },
  {
    title: "Canonical Products & R2",
    description: "Quản lý SKU biến thể, tồn kho tập trung & đồng bộ td-web",
    status: "Ticket 02",
    icon: PackageIcon,
  },
  {
    title: "Shopee, TikTok & YouTube",
    description: "Kết nối đa shop OAuth2 & tự động refresh token",
    status: "Ticket 03",
    icon: Link2Icon,
  },
  {
    title: "AI Chatbot & Hyperframes",
    description: "Tạo mô tả, fill SDK payload & render video Shorts/Reels",
    status: "Ticket 05–07",
    icon: BotIcon,
  },
];

export default function DashboardHomePage() {
  const { user } = useAuth();
  const displayName = user?.username || user?.name || user?.email || "Operator";

  return (
    <DashboardShell title="Omnichannel Dashboard">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight">
          Xin chào, {displayName}
        </h2>
        <p className="text-sm text-muted-foreground">
          Khung điều phối bán hàng đa kênh (Shopee, TikTok Shop, YouTube,
          td-web) đã sẵn sàng.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {ROADMAP_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.title}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Icon className="text-primary" />
                  <Badge
                    variant={card.status === "Active" ? "default" : "secondary"}
                  >
                    {card.status}
                  </Badge>
                </div>
                <CardTitle className="text-base">{card.title}</CardTitle>
                <CardDescription>{card.description}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          );
        })}
      </div>
    </DashboardShell>
  );
}
