---
name: TD Shop ERP UI
description: Hệ thống giao diện áp dụng bộ token màu Apple Design Analysis cho Omnichannel E-Commerce Dashboard (`td-erp`), kết hợp nền Canvas Parchment (#f5f5f7), Card trắng (#ffffff) và Action Blue (#0066cc).
colors:
  primary: "#0066cc"
  primary-focus: "#0071e3"
  primary-on-dark: "#2997ff"
  ink: "#1d1d1f"
  body-on-dark: "#ffffff"
  body-muted: "#cccccc"
  ink-muted-80: "#333333"
  ink-muted-48: "#7a7a7a"
  divider-soft: "#f0f0f0"
  hairline: "#e0e0e0"
  canvas: "#ffffff"
  canvas-parchment: "#f5f5f7"
  surface-pearl: "#fafafc"
  surface-tile-1: "#272729"
  surface-tile-2: "#2a2a2c"
  surface-tile-3: "#252527"
  surface-black: "#000000"
  surface-chip-translucent: "#d2d2d7"
typography:
  display:
    fontFamily: "var(--font-geist-sans), -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 1.25rem + 1.2vw, 2rem)"
    fontWeight: 600
    lineHeight: 1.15
  body:
    fontFamily: "var(--font-geist-sans), -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.47
  mono:
    fontFamily: "var(--font-geist-mono), ui-monospace, Menlo, Monaco, Consolas, monospace"
rounded:
  sm: "8px"
  md: "11px"
  lg: "15px"
  xl: "18px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
---

# Design System: TD Shop ERP (Apple Design Token System)

Tham chiếu từ `med-inventory/med-ui/DESIGN.md`:
- **Light mode:** Nền chính `--background` dùng `canvas-parchment` (`#f5f5f7`), Sidebar dùng `surface-pearl` (`#fafafc`), Card số liệu & bảng dùng `canvas` (`#ffffff`) với đường kẻ mảnh `hairline` (`#e0e0e0`).
- **Dark mode:** Nền chính `surface-black` (`#000000`), Card dùng `surface-tile-1` (`#272729`), Popover dùng `surface-tile-2` (`#2a2a2c`), chữ chính `#ffffff` và chữ phụ `#cccccc`.
- **Action Color:** Duy nhất **Action Blue** (`#0066cc` Light / `#2997ff` Dark) với Focus Ring `#0071e3`.
- **Trạng thái nghiệp vụ & Chart:** Bổ sung `--status-ok`, `--status-warning`, `--status-critical` và `--chart-1..5` theo thang màu Apple HIG để phân biệt rõ trạng thái publish, sync kênh và tồn kho.
