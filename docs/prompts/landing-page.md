# Brief: Landing page có animation cho Bếp Nhà (`/gioi-thieu`)

## Bối cảnh
Bếp Nhà là cộng đồng công thức nấu ăn song ngữ Việt/Anh. Vòng lặp sản phẩm:
**Khám phá → Nấu theo từng bước → Chia sẻ Cooksnap → Giúp người khác tìm món**.
Trang này phải khiến khách muốn đăng ký và giúp thành viên mới hiểu nhanh sản phẩm làm được gì,
bằng một câu chuyện kể qua cuộn trang: căn bếp → món ăn → cộng đồng.

## Đã cấu hình sẵn (scaffold)
| File | Trạng thái |
|---|---|
| `client/src/pages/LandingPage.jsx` | Trang khung: meta SEO, hero tĩnh (h1 + 2 CTA), comment liệt kê 8 section cần làm |
| `client/src/routes/AppRoutes.jsx` | Route `/gioi-thieu` trong `AppLayout` (public) |
| `client/src/layouts/AppLayout.jsx` | Link "Giới thiệu" ở cột footer "Về Bếp Nhà" |
| `client/src/utils/landing.js` | `stickyProgress`, `activeStepIndex`, `timeLeft`, `pickHeroRecipes` |
| `client/src/utils/landing.test.js` | Test cho các hàm trên, đã thêm vào script `npm test` của client |
| `client/src/styles/global.css` | Khối cuối file `/* Landing page */`, prefix `lp-` |
| `client/src/lib/locale.js` | Bản dịch EN cho các chuỗi hiện có của trang |

## Ràng buộc kỹ thuật
- React 18 + JS + Vite + react-router-dom v7. **Không thêm dependency** (framer-motion, GSAP, Lottie, three.js…). Chỉ dùng CSS keyframes/transition, SVG, IntersectionObserver và requestAnimationFrame.
- Tái sử dụng `useReveal`, `revealClass`, `useCountUp`, `usePointerParallax`, `usePrefersReducedMotion` trong `client/src/lib/useMotion.js`. Hook mới (ví dụ `useStickyProgress`, `useInViewport`) đặt ở đó và dùng hàm thuần trong `utils/landing.js`.
- Chỉ dùng design token sẵn có: `--paper*`, `--ink*`, `--green*`, `--terra*`, `--gold*`, `--font-display` (Fraunces), `--radius-*`, `--shadow-*`, `--ease-out-soft`. Không tạo bảng màu mới.
- Logo dùng `BrandMark` (`components/BrandLogo.jsx`) nếu file này tồn tại; nếu không, dùng logo hiện có trong header. Icon dùng `components/Icon.jsx`. Nút dùng class `primary-button` / `secondary-button` / `button-link`.
- CSS chỉ thêm vào khối `lp-` cuối `global.css`. Không sửa style của trang khác.
- Mọi chuỗi UI qua `localizeText` / `localizeValue`, kèm bản dịch EN trong `ENGLISH` của `locale.js`.
- Chỉ gọi API công khai có sẵn trong `services/apiClient.js`: `recipeApi.list` (`featured`, `sort`, `limit`), `taxonomyApi.categories`, `taxonomyApi.tags`, `discoveryApi.trendingKeywords`, `challengeApi.list({ status })`. Không thêm endpoint backend. Nếu cần thì dừng lại và hỏi.
- CTA thứ hai: `/dang-ky` khi là khách, `/cong-thuc-moi` khi đã đăng nhập (dùng auth context như `HomePage.jsx`).

## Section và animation
1. **`lp-hero` "Mở nắp nồi"**: h1 Fraunces hiện từng dòng (mask trượt lên), hơi nước SVG bốc lên lặp chậm, 3–4 ảnh món thật (`pickHeroRecipes` + `optimizedImageUrl`) xếp chồng có parallax theo con trỏ.
2. **`lp-marquee`**: danh mục và tag từ API, hai hàng chạy ngược chiều, dừng khi hover/focus. Có nút tạm dừng cho bàn phím.
3. **`lp-steps` "Nấu theo từng bước"**: section sticky cao khoảng 300vh. Bên trái là 3 bước (Tìm món → Nấu → Khoe Cooksnap), bên phải là mockup điện thoại đổi màn hình theo `activeStepIndex(stickyProgress(...), 3)`, có đồng hồ hẹn giờ minh họa.
4. **`lp-pantry` "Tủ lạnh còn gì?"**: chip nguyên liệu rơi vào nồi, thẻ công thức gợi ý bật ra. Link `/tu-lanh`.
5. **`lp-stats`**: count-up khi vào khung nhìn, dùng số lấy từ `meta.total` của API. **Không bịa số.** Không có dữ liệu thì ẩn section.
6. **`lp-featured`**: món nổi bật hiện lần lượt (stagger), nghiêng nhẹ 3D khi hover. Dùng lại `RecipeCard`.
7. **`lp-challenges`**: thử thách đang diễn ra, hiển thị thời gian còn lại bằng `timeLeft`. Link `/thu-thach/:id`.
8. **`lp-cta`**: con dấu xoay tròn (tham khảo `HeroStamp` trong `HomePage.jsx` nếu có) và nút đăng ký có hiệu ứng ánh sáng lướt qua.

## Nguyên tắc chuyển động
- Chỉ animate `transform` và `opacity`. Thời lượng 300–900ms, easing `--ease-out-soft`. Mỗi lần chỉ một chuyển động chính trong khung nhìn.
- `prefers-reduced-motion: reduce`: tắt parallax, marquee, sticky-scroll và hơi nước; nội dung hiện ngay.
- Màn hình < 768px: bỏ sticky-scroll (chuyển thành danh sách dọc), bỏ parallax.
- Tạm dừng animation lặp khi tab bị ẩn hoặc section ra khỏi khung nhìn.
- CLS ≈ 0: ảnh có `width`/`height`, ảnh dưới màn hình đầu tiên dùng `loading="lazy"`.

## Trạng thái và accessibility
- Mỗi section lấy dữ liệu có trạng thái loading (skeleton), empty (ẩn hoặc hiện thông điệp thay thế), error (nút thử lại). Trang vẫn đẹp khi mọi API lỗi.
- Đúng thứ tự `h1` → `h2`. Phần tử trang trí đặt `aria-hidden`. Số count-up có bản `sr-only`. Focus ring rõ ràng. Độ tương phản đạt WCAG AA.

## Hoàn thành khi
- `npm run lint`, `npm test`, `npm run build` trong `client/` đều pass. Hàm thuần mới có test trong `landing.test.js`.
- Đã kiểm tra trên trình duyệt ở 375px, 768px, 1280px và khi bật reduced motion.
- Đã cập nhật `README.md` (Features) và `BUSINESS_REQUIREMENTS.md` mục 7.
- Báo cáo: file đã đổi, tóm tắt, lệnh đã chạy và kết quả, giả định, việc còn lại.
