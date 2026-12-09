# Hướng Dẫn Dự Án & Quy Trình Phát Triển (`td-shop-app`)

Tài liệu tổng hợp dành cho người vận hành/phát triển dự án **Omnichannel E-Commerce Dashboard & AI Product/Media Agent** (Shopee, TikTok Shop, YouTube, Instagram, `td-web`).

---

## 1. Cấu trúc Monorepo hiện tại

| Thư mục | Công nghệ | Vai trò |
|---|---|---|
| `td-api` | NestJS v12, TypeORM, MySQL, Vitest + Supertest | Backend trung tâm (Auth/RBAC, Products, Channel Adapters, AI Agent, Queue) |
| `td-erp` | Next.js App Router, Tailwind v4, `shadcn/ui` (Apple Design Tokens) | Dashboard quản trị đa kênh & AI Studio |
| `td-web` | Next.js 15, Tailwind v4 | Storefront bán hàng công khai |
| `docs/` | Markdown | Spec kỹ thuật ([omnichannel-ai-dashboard-spec.md](./specs/omnichannel-ai-dashboard-spec.md)), Guide marketing & tài liệu hướng dẫn |
| `graphify-out/` | Knowledge Graph | Bản đồ cấu trúc code & quan hệ symbol để AI tra cứu nhanh |

---

## 2. Chạy thử & Kiểm tra Local (Sau Ticket 01)

### Backend (`td-api`)
```bash
cd td-api
npm install
npm run dev          # Chạy dev server (cần MySQL cấu hình trong td-api/.env)
npm run build        # Build kiểm tra TypeScript (nest build)
npm run test:e2e     # Chạy Supertest e2e tests qua Vitest (5/5 tests)
```
- **API Versioning & Swagger:** Global prefix `api`, URI versioning `v1`/`v2`, Swagger tại `/swagger`.
- **Đa ngôn ngữ qua Header:** Gửi `Accept-Language: vi` (mặc định) hoặc `Accept-Language: en`. `AllExceptionsFilter` tự động dịch thông báo lỗi hệ thống/auth và trả `Content-Language` tương ứng.

### Dashboard (`td-erp`)
```bash
cd td-erp
# Tạo .env.local từ .env.local.example (mặc định NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1)
npm install
npm run dev          # Mở http://localhost:3000 (hoặc /login)
npm run build        # Build production + check TypeScript
```
- Đăng nhập bằng tài khoản sẵn có trong `td-api`. Mọi request từ `td-erp` tự động đính kèm `Accept-Language: vi`.

---

## 3. Cấu hình Storage (MinIO Offline vs Cloudflare R2)

`td-api` dùng chuẩn **S3 API** (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`), nên bạn có thể chọn 1 trong 2 cách mà **không cần sửa code**:

### Cách A — Test 100% Offline bằng MinIO (Docker, 0đ)
- Chạy MinIO local ở `http://localhost:9000`.
- Trỏ `S3_ENDPOINT=http://localhost:9000` trong `td-api/.env`.

### Cách B — Test bằng Cloudflare R2 thật (Free Tier 10GB/tháng, Egress \$0)
1. Vào **Cloudflare Dashboard -> R2**, tạo bucket (ví dụ `td-shop-dev`).
2. Bật **Public Development URL (`r2.dev`)** để xem ảnh/video trực tiếp mà chưa cần domain riêng.
3. Cấu hình **CORS Policy** cho phép `http://localhost:3000` (`GET`, `PUT`, `POST`, `HEAD`).
4. Tạo **R2 API Token** (quyền *Object Read & Write*) và điền vào `.env`:
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` (`S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com`).

> [!TIP]
> Khi cần test **OAuth callback / Webhook** từ TikTok Shop hoặc Shopee bắn về máy local (yêu cầu HTTPS public), dùng **Cloudflare Tunnel**:
> `cloudflared tunnel --url http://localhost:8000`

---

## 3.5. Cấu hình Redis (BullMQ) & Kết nối Kênh (`td-api/.env`)

Xem đầy đủ mẫu tại [td-api/.env.example](../td-api/.env.example).

### Redis cho hàng đợi BullMQ (Sync Taxonomy, Import, Publish, Video)
- **Chạy local không cần Redis (mặc định):** Để `REDIS_ENABLED=false` trong `td-api/.env` — `td-api` sẽ chạy các tác vụ sync/import trực tiếp trong process mà không báo lỗi kết nối Redis.
- **Bật BullMQ + Redis (Docker 0đ hoặc VPS):**
  ```bash
  docker run -d --name td-redis -p 6379:6379 redis:7-alpine
  ```
  Sau đó bật trong `td-api/.env`:
  ```env
  REDIS_ENABLED=true
  REDIS_HOST=localhost
  REDIS_PORT=6379
  REDIS_PASSWORD=
  ```

### OAuth Kênh & Mã hóa Token
- `CHANNEL_TOKEN_ENCRYPTION_KEY`: Chuỗi bí mật 32+ ký tự để mã hóa AES-256-GCM cho OAuth token trong MySQL.
- **Shopee (`SHOPEE_MODE`):**
  - `SHOPEE_MODE=mock`: Dùng để dev/test toàn bộ luồng khi shop chưa đạt chuẩn *Mall / Preferred Seller* để vào `open.shopee.com`.
  - Khi có key thật (Sandbox hoặc Live): đổi `SHOPEE_MODE=sandbox` (hoặc `live`) và điền `SHOPEE_PARTNER_ID`, `SHOPEE_PARTNER_KEY`, `SHOPEE_API_BASE`.
- **TikTok Shop & YouTube:** Điền `TIKTOK_APP_KEY`, `TIKTOK_APP_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (hoặc dùng nút **"Gắn Token Sandbox"** trên `/channels` của `td-erp`).

### AI Agent (`AI_PROVIDER=gemini` hoặc `omniroute`)
- **Dùng Gemini trực tiếp:** `AI_PROVIDER=gemini`, điền `GEMINI_API_KEY` (lấy từ Google AI Studio) và `GEMINI_MODEL=gemini-2.5-flash`.
- **Dùng qua OmniRoute (OpenAI-compatible gateway):** `AI_PROVIDER=omniroute`, điền `OMNIROUTE_BASE_URL` (mặc định `http://localhost:20128/v1`), `OMNIROUTE_API_KEY`, và `OMNIROUTE_MODEL`.

---

## 4. Bộ Skills đã cài & Khi nào sử dụng

Toàn bộ skill nằm trong `.agents/skills/` (quản lý qua `skills-lock.json`):

| Giai đoạn | Skill / Lệnh nên gọi | Mục đích |
|---|---|---|
| **1. Lên ý tưởng & Chốt Spec** | `/grill-me`, `domain-modeling`, `/to-spec` | Hỏi đáp chốt ranh giới nghiệp vụ, mô hình dữ liệu và xuất file Spec |
| **2. Chia nhỏ & Code** | `/to-tickets`, `implement-spec`, `codebase-design` | Tách vertical slices và triển khai từng ticket |
| **3. Backend (`td-api`)** | `/nestjs-best-practices` | Kiểm tra DI, Exception Filter, ValidationPipe, Migrations, Rate Limit |
| **4. Frontend (`td-erp`, `td-web`)** | `/shadcn`, `/vercel-react-best-practices` | Dựng UI đúng chuẩn `shadcn/ui` (Base UI `render` prop) và tối ưu Next.js |
| **5. Kiểm thử & Review** | `/tdd`, `/code-review` | Viết test hành vi từ API/Adapter seam và review diff trước khi merge |
| **6. Tra cứu Codebase** | `/graphify` | Cập nhật/truy vấn knowledge graph (`graphify-out/`) sau các thay đổi lớn |

*Ghi chú: 2 skill phục vụ chạy bên trong AI Chatbot (`product-marketing` từ `coreyhaines31/marketingskills` và `hyperframes` từ `heygen-com/hyperframes`) sẽ được nạp khi triển khai Ticket 05 và Ticket 07.*

---

## 5. Lộ trình 9 Tickets

| Ticket | Nội dung | Trạng thái |
|---|---|---|
| **01** | `td-api` NestJS v12 + Hardening + i18n & `td-erp` Next.js + `shadcn/ui` Auth Shell | **Hoàn thành** |
| **02** | `CanonicalProduct` + `ProductVariant` + S3/R2 Upload + đồng bộ `td-web` | **Hoàn thành** |
| **03** | Multi-account OAuth & Auto Token Refresh (Shopee, TikTok, YouTube) | **Hoàn thành** |
| **04** | Redis + BullMQ Taxonomy Cache Sync & Import sản phẩm cũ | **Hoàn thành** |
| **05** | AI Chatbot Agent + `product-direction` Skill + `ProductContext` Store | **Hoàn thành** |
| **06** | Auto-Fill SDK Payloads + Preview & Publish (Shopee, TikTok) | **Hoàn thành** |
| **07** | Hyperframes Video Stream + R2 Approval + YouTube Publishing | **Hoàn thành** |
| **08** | Omnichannel Order & Revenue Analytics Snapshots | **Hoàn thành** |
| **09** | Instagram Reels Adapter (Post-MVP) | Sẵn sàng (Post-MVP) |
