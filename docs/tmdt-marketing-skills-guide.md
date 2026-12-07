# Guide: Dùng `coreyhaines31/marketingskills` cho Phase Build Trang TMĐT Đồ Gia Dụng

- **Nguồn repo:** https://github.com/coreyhaines31/marketingskills
- **Mục tiêu dự án:** Xây dựng trang thương mại điện tử (TMĐT) bán đồ gia dụng.
- **Lệnh cài đặt vào workspace:**
  ```bash
  npx skills add coreyhaines31/marketingskills
  ```

> [!NOTE]
> Bộ skill này tập trung vào **marketing, chuyển đổi (CRO), nội dung và tracking**. Nó **không thay thế** các skill/quy tắc kỹ thuật (database, API, giỏ hàng, thanh toán, tồn kho, bảo mật, đồng bộ ERP/POS).

---

## 1. Nhóm skill dùng NGAY trong Phase Build

Áp dụng song song khi thiết kế UI/UX, cấu trúc trang và code frontend/backend:

| Skill | Ứng dụng cụ thể cho TMĐT đồ gia dụng | Thời điểm dùng |
|---|---|---|
| `product-marketing` | Chốt tệp khách hàng (gia đình trẻ, người thuê nhà, mua biếu tặng...), điểm đau (bảo hành, độ bền, tiêu thụ điện, kích thước) và thông điệp chính. | Trước khi chốt layout & copy trang chủ |
| `site-architecture` | Thiết kế cấu trúc cây danh mục (Nhà bếp, Dọn dẹp, Phòng ngủ...), bộ lọc (giá, công suất, dung tích, hãng), URL chuẩn SEO và internal link. | Khi thiết kế router / sitemap / navigation |
| `seo-audit` | Kiểm tra meta tags, schema sản phẩm (Product, Review, Offer), tốc độ tải trang (Core Web Vitals), indexation cho các trang public. | Trong lúc build & trước khi deploy |
| `cro` | Tối ưu luồng mua hàng giảm rơi rớt: trang chi tiết sản phẩm (PDP), nút Mua ngay / Thêm vào giỏ, form checkout ít bước, hiển thị phí ship & chính sách đổi trả rõ ràng. | Khi build trang sản phẩm & giỏ hàng/checkout |
| `marketing-psychology` | Áp dụng đúng chỗ các yếu tố tăng niềm tin cho ngành gia dụng: đánh giá thực tế (social proof), tem bảo hành, cam kết chính hãng, combo/upsell phụ kiện. | Khi thiết kế các block tin cậy trên PDP |
| `copywriting` & `copy-editing` | Viết microcopy rõ ràng, dễ quét cho thông số kỹ thuật, hướng dẫn chọn size/công suất, empty state giỏ hàng, thông báo lỗi form, CTA. | Khi hoàn thiện UI copy & trang sản phẩm |
| `analytics-tracking` | Thiết kế và gắn chuẩn event tracking ngay trong code (GA4 / Meta Pixel / CAPI / GTM): `view_item`, `add_to_cart`, `begin_checkout`, `purchase`. | Song song khi code frontend checkout |

---

## 2. Nhóm skill để dành cho Phase Launch & Tăng trưởng (sau MVP)

- **`emails` / `sms`:** Luồng nhắc giỏ hàng bỏ quên (abandoned cart), xác nhận đơn, chăm sóc sau bán & nhắc bảo hành/thay lõi lọc.
- **`ai-seo`:** Tối ưu nội dung so sánh sản phẩm, hướng dẫn chọn mua đồ gia dụng để xuất hiện trên công cụ tìm kiếm AI (ChatGPT, Perplexity, Google AI Overviews).
- **`ads` / `ad-creative`:** Tạo góc tiếp cận & nội dung chạy quảng cáo (Meta, Google Shopping, TikTok) khi đã có trang bán hàng ổn định.
- **`social`:** Nội dung review, mẹo sử dụng đồ gia dụng trên mạng xã hội.
- **`ab-testing`:** Thử nghiệm A/B giá hiển thị, bố cục nút mua hàng hoặc ưu đãi miễn phí vận chuyển khi đã có traffic.

---

## 3. Phần KHÔNG dùng bộ skill này (cần xử lý bằng kỹ thuật riêng)

- Kiến trúc hệ thống, schema database (sản phẩm nhiều biến thể màu/dung tích, combo, kho hàng).
- Tích hợp thanh toán, vận chuyển, đồng bộ đơn/tồn kho với `td-api` / `td-erp` / `td-web`.
- Bảo mật, phân quyền, xử lý lỗi và kiểm thử tự động.

---

## 4. Workflow kết hợp CRO với `/grill-me` và Design Taste / Hallmark

Luồng áp dụng chuẩn trong quá trình phát triển:
`product-marketing` + `site-architecture` + `cro` (ràng buộc luồng) -> **`/grill-me`** chốt spec -> code UI bằng **Design Taste / Hallmark** -> **`cro`** (audit) check lại PDP/Cart/Checkout trước khi ship.

1. **Trong lúc chạy `/grill-me` (Trước khi code UI):**
   - Đưa `cro` + `marketing-psychology` vào như yêu cầu chức năng & chuyển đổi: mỗi trang phục vụ 1 hành động chính, tối giản bước checkout (guest checkout, minh bạch phí ship sớm), bắt buộc có khối niềm tin đồ gia dụng (bảo hành, đổi trả, chính hãng, đánh giá) gần nút mua.
   - **Phân vai:** **CRO** quyết định *cần gì và thứ tự ưu tiên nào để khách bấm mua*; **Design Taste / Hallmark** quyết định *hình thức, nhịp điệu và chất lượng thẩm mỹ UI*.
2. **Ngay sau khi dựng xong PDP / Cart / Checkout (Trong lúc build):**
   - Dùng `cro` + `copywriting` rà soát lại: sticky buy bar trên mobile, thông số kỹ thuật dễ quét, CTA/empty state/lỗi form rõ ràng, không phát sinh phí ẩn ở bước cuối.
3. **Sau khi launch có traffic thật:**
   - Dựa vào dữ liệu từ `analytics-tracking` (`view_item` -> `add_to_cart` -> `begin_checkout` -> `purchase`) để dùng `cro` + `ab-testing` xử lý đúng điểm rơi đơn.

---

## 5. Checklist kiểm tra nhanh khi Build

- [ ] Đã chốt cấu trúc danh mục & URL thân thiện SEO (`site-architecture`)
- [ ] Trang chi tiết sản phẩm có đủ: ảnh/video thực tế, thông số dễ đọc, bảo hành/đổi trả, đánh giá (`cro`, `marketing-psychology`)
- [ ] Luồng giỏ hàng & checkout tối giản, minh bạch phí ship (`cro`)
- [ ] Đã gắn đủ event `view_item` -> `add_to_cart` -> `begin_checkout` -> `purchase` (`analytics-tracking`)
- [ ] Trang public đạt chuẩn meta tags, Product schema và Core Web Vitals (`seo-audit`)
  