"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BotIcon,
  ChevronUpIcon,
  LayoutDashboardIcon,
  Link2Icon,
  LogOutIcon,
  PackageIcon,
  SendIcon,
  StoreIcon,
  VideoIcon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth-context";

const NAV_GROUPS = [
  {
    label: "Tổng quan",
    items: [
      {
        title: "Dashboard",
        href: "/",
        icon: LayoutDashboardIcon,
        badge: null,
      },
    ],
  },
  {
    label: "Danh mục & Kênh bán",
    items: [
      {
        title: "Sản phẩm gốc",
        href: "/products",
        icon: PackageIcon,
        badge: "T02",
      },
      {
        title: "Kết nối kênh",
        href: "/channels",
        icon: Link2Icon,
        badge: "T03",
      },
      {
        title: "Đăng đa kênh",
        href: "/publish",
        icon: SendIcon,
        badge: "T06",
      },
    ],
  },
  {
    label: "AI Studio",
    items: [
      {
        title: "AI Product Agent",
        href: "/ai-agent",
        icon: BotIcon,
        badge: "T05",
      },
      {
        title: "Video Studio",
        href: "/videos",
        icon: VideoIcon,
        badge: "T07",
      },
    ],
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const displayName = user?.username || user?.name || user?.email || "Operator";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <StoreIcon />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold leading-none">
              TD Shop ERP
            </span>
            <span className="text-xs text-muted-foreground">
              Omnichannel Console
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={isActive}
                        render={<Link href={item.href} />}
                      >
                        <Icon />
                        <span className="flex-1 truncate">{item.title}</span>
                        {item.badge ? (
                          <Badge variant="secondary">{item.badge}</Badge>
                        ) : null}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton className="w-full justify-between" />
                }
              >
                <div className="flex items-center gap-2 truncate">
                  <Avatar className="size-6">
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  <span className="truncate text-sm">{displayName}</span>
                </div>
                <ChevronUpIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="end">
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={logout}>
                    <LogOutIcon />
                    <span>Đăng xuất</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
