"use client";

import React from "react";
import { DashboardShell } from "@/components/dashboard-shell";
import { AiProductDrawer } from "@/components/ai-product-drawer";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AiAgentPage() {
  return (
    <DashboardShell title="AI Product Agent">
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>AI Chatbot Agent &amp; Skill Studio</CardTitle>
          <CardDescription>
            Chạy skill product-direction từ ảnh, link hoặc mô tả để tạo
            ProductContext chuẩn trước khi fill payload Shopee/TikTok và kịch
            bản video.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AiProductDrawer />
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
