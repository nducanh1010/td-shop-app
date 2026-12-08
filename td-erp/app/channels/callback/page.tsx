"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import { ChannelType, submitChannelCallback } from "@/lib/channels-api";

function OAuthCallbackHandler() {
  const router = useRouter();
  const params = useSearchParams();
  const { accessToken } = useAuth();
  const [statusText, setStatusText] = useState("Đang xử lý kết nối OAuth...");

  useEffect(() => {
    const channel = (params.get("channel") || "shopee") as ChannelType;
    const code = params.get("code");
    const shopId = params.get("shop_id") || undefined;

    if (!accessToken || !code) {
      if (!code) {
        setStatusText("Thiếu mã authorization code từ nhà cung cấp.");
      }
      return;
    }

    let cancelled = false;
    async function exchange() {
      try {
        await submitChannelCallback(accessToken!, channel, {
          code: code!,
          externalAccountId: shopId,
        });
        if (!cancelled) {
          toast.success(`Kết nối ${channel.toUpperCase()} thành công`);
          router.replace("/channels");
        }
      } catch (err) {
        if (!cancelled) {
          setStatusText(
            err instanceof Error ? err.message : "Trao đổi token OAuth thất bại",
          );
        }
      }
    }

    void exchange();
    return () => {
      cancelled = true;
    };
  }, [accessToken, params, router]);

  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>OAuth Callback</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{statusText}</p>
      </CardContent>
    </Card>
  );
}

export default function ChannelOAuthCallbackPage() {
  return (
    <DashboardShell title="Xác thực kênh bán hàng">
      <Suspense fallback={<p className="text-sm">Đang tải...</p>}>
        <OAuthCallbackHandler />
      </Suspense>
    </DashboardShell>
  );
}
