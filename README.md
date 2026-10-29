# Bếp Nhà — Nền tảng cộng đồng công thức nấu ăn

Nền tảng web để cộng đồng tìm kiếm, lưu, chia sẻ và thực hành các công thức nấu ăn tại nhà. Sản phẩm lấy cảm hứng từ mô hình Cookpad nhưng sử dụng thương hiệu, nội dung, hình ảnh và thiết kế riêng.

Trọng tâm nội dung: món Việt và món quốc tế, món ăn hằng ngày, món chay / thuần chay, eat clean, công thức đơn giản có hình ảnh thực tế, và vòng lặp tương tác **công thức → người nấu → cooksnap → khám phá**.

---

## Mục lục

- [Tính năng](#tính-năng)
- [Công nghệ](#công-nghệ)
- [Kiến trúc](#kiến-trúc)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Yêu cầu môi trường](#yêu-cầu-môi-trường)
- [Cài đặt & chạy local](#cài-đặt--chạy-local)
- [Biến môi trường](#biến-môi-trường)
- [Dữ liệu seed](#dữ-liệu-seed)
- [Ảnh & Cloudinary](#ảnh--cloudinary)
- [Kiểm thử & chất lượng](#kiểm-thử--chất-lượng)
- [Tổng quan API](#tổng-quan-api)
- [Quy ước phát triển](#quy-ước-phát-triển)

---

## Tính năng

### Người dùng & xác thực
- Đăng ký, đăng nhập bằng email hoặc username, refresh token rotation, đăng xuất.
- Đăng xuất toàn bộ thiết bị (thu hồi mọi phiên đăng nhập).
- Hồ sơ public (avatar, bio, follower/following, công thức, cooksnap, bộ sưu tập công khai).
- Trang tài khoản: sửa hồ sơ, đổi mật khẩu (thu hồi các phiên khác), công thức của tôi, kho đã lưu, thông báo.

### Công thức
- Tạo, sửa, lưu nháp, gửi duyệt và xuất bản theo quyền; visibility `PUBLIC` / `PRIVATE` / `UNLISTED`.
- Nguyên liệu, bước nấu, danh mục, tag, ảnh cover và gallery.
- Quy trình biên tập: thành viên gửi duyệt → editor/admin duyệt, từ chối hoặc yêu cầu chỉnh sửa; tác giả nhận thông báo kèm ghi chú; mọi thao tác ghi audit log.
- Editor/admin sửa trực tiếp nội dung công thức và giữ nguyên trạng thái `PUBLISHED`; gắn/bỏ nổi bật cho công thức.
- Trang danh sách và chi tiết responsive với đầy đủ loading / empty / error / not-found state.
- Đổi số khẩu phần trên UI (tự scale định lượng số, giữ nguyên "vừa đủ", "tùy khẩu vị").
- In công thức, chia sẻ đường dẫn, đếm lượt xem hợp lệ (một viewer/ngày/công thức).

### Tìm kiếm & khám phá
- Tìm kiếm tiếng Việt có dấu / không dấu bằng full-text + `pg_trgm` + `unaccent`.
- Gợi ý tìm kiếm (autocomplete) cho công thức, tag và danh mục.
- Lọc theo danh mục, tag, thời gian nấu, nguyên liệu, chế độ ăn (chay, thuần chay, eat clean, không gluten, không sữa) và có cooksnap.
- Sắp xếp mới nhất / phổ biến / nhiều cooksnap, phân trang, giới hạn `limit`.
- Trang chủ: nội dung biên tập nổi bật, mới nhất, món chay, eat clean, nhiều cooksnap, được lưu nhiều, từ khóa thịnh hành và banner.

### Cộng đồng
- Bookmark / bỏ bookmark, bộ sưu tập cá nhân public/private.
- Cooksnap với upload ảnh qua Cloudinary signed upload.
- Bình luận có trả lời (nested một cấp), soft delete và rate limit chống spam.
- Follow / unfollow và feed trộn công thức + cooksnap.
- Thử thách: editor/admin tạo, người dùng gửi công thức public trong thời gian `ACTIVE`, chống trùng, chặn khi hết hạn.
- Trung tâm thông báo trong ứng dụng cho comment, cooksnap, follow và cập nhật biên tập.

### Kiểm duyệt & quản trị
- Báo cáo công thức / bình luận / cooksnap; hàng đợi moderation, dismiss / hide / restore, audit log.
- Hàng đợi duyệt công thức và quản lý danh mục/tag tại `/bien-tap`.
- Quản lý banner trang chủ tại `/bien-tap` (ảnh, tiêu đề, mô tả, liên kết, thứ tự, lịch hiển thị, bật/tắt).
- Admin quản lý người dùng, role/status, cảnh báo và khóa tạm thời tài khoản (tự kích hoạt lại khi hết hạn).
- Bảng quản lý nội dung với lọc, tìm kiếm, ẩn/khôi phục/xóa mềm và thao tác hàng loạt.
- Soft delete cho User, Recipe, Cooksnap và Comment.

### SEO & giao diện
- URL dùng slug, title/description/Open Graph, canonical, Recipe structured data (`application/ld+json`).
- `sitemap.xml` (tự chuyển sang dạng index `sitemap-:page.xml` khi > 40.000 URL) và `robots.txt`.
- Thiết kế responsive cho mobile, tablet và desktop; ảnh có `alt` và lazy loading.

---

## Công nghệ

| Lớp | Công nghệ |
|-----|-----------|
| Frontend | React + JavaScript + Vite, React Router |
| Backend | Node.js + Express.js (ES Modules) |
| Database | PostgreSQL 16 + Prisma ORM |
| Search | PostgreSQL Full-Text Search + `pg_trgm` + `unaccent` |
| Media | Cloudinary signed upload, metadata trong `media_assets` |
| Cache / rate limit | Redis (fallback in-memory khi Redis không khả dụng) |
| Auth | Access token (JWT ngắn hạn) + refresh token (có thể thu hồi) qua cookie |
| Background | Worker dọn ảnh mồ côi (`media-cleanup-worker`) |

---

## Kiến trúc

- Kiến trúc **modular monolith**.
- Frontend gọi REST API qua service (`client/src/services/apiClient.js`) và custom hook.
- Backend tách lớp rõ ràng: **route → controller → service → validator / repository → Prisma**.
- Tất cả API dùng prefix `/api/v1` và response thống nhất `{ data, meta, error }`; lỗi có `error.code` ổn định.
- Ảnh lưu trong object storage (Cloudinary), **không** lưu binary trong PostgreSQL.

---

## Cấu trúc thư mục

```text
.
├── client/                      # React + Vite
│   └── src/
│       ├── app/ components/ layouts/ pages/
│       ├── features/            # auth, recipes, search, bookmarks, collections, ...
│       ├── services/            # gọi API
│       ├── hooks/ lib/ routes/ utils/ styles/
│       └── main entry
├── server/                      # Node.js + Express
│   ├── src/
│   │   ├── config/ routes/ controllers/ services/ validators/ middlewares/ workers/
│   │   ├── app.js  server.js
│   └── prisma/
│       ├── schema.prisma
│       ├── migrations/
│       ├── seed.js
│       ├── fetch-dish-images.mjs
│       └── data/
│           ├── dishes/          # 130 món chia theo nhóm
│           └── dish-images.json # manifest ảnh Cloudinary của seed
│   └── test/
├── docker-compose.yml           # postgres, redis, media-cleanup-worker
├── Dockerfile.worker
└── package.json                 # npm workspaces (client + server)
```

---

## Yêu cầu môi trường

- Node.js **20+** và npm **10+**.
- Docker Desktop nếu muốn chạy PostgreSQL/Redis local.
- Tài khoản Cloudinary (chỉ cần khi test upload ảnh thật).

---

## Cài đặt & chạy local

### 1. Cài phụ thuộc

```bash
npm install
```

### 2. Tạo file môi trường

```bash
# Windows
copy server\.env.example server\.env
copy client\.env.example client\.env

# macOS/Linux
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Không commit file `.env` hoặc secret thật.

### 3. Khởi động hạ tầng

```bash
docker compose up -d postgres redis
```

### 4. Chuẩn bị database

```bash
npm run prisma:generate
npm run prisma:validate
npm run prisma:migrate
npm run prisma:seed
```

### 5. Chạy ứng dụng

```bash
npm run dev:server   # API: http://localhost:3000/api/v1
npm run dev:client   # Web: http://localhost:5173
```

Kiểm tra sức khỏe dịch vụ:

- `GET /api/v1/health`
- `GET /api/v1/health/redis`

---

## Biến môi trường

### `server/.env`

| Biến | Mô tả | Mặc định |
|------|-------|----------|
| `NODE_ENV` | Môi trường chạy | `development` |
| `PORT` | Cổng API | `3000` |
| `CORS_ORIGIN` | Origin được phép (frontend) | `http://localhost:5173` |
| `PUBLIC_SITE_URL` | Domain công khai cho canonical/sitemap/robots | lấy theo `CORS_ORIGIN` |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL | — |
| `JWT_ACCESS_SECRET` | Secret cho access token | — |
| `JWT_REFRESH_SECRET` | Secret cho refresh token | — |
| `JWT_ACCESS_EXPIRES_IN` | Hạn access token | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Hạn refresh token | `30d` |
| `AUTH_COOKIE_NAME` | Tên cookie refresh | `recipe_refresh_token` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | — |
| `CLOUDINARY_API_KEY` | Cloudinary API key | — |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | — |
| `CLOUDINARY_MAX_FILE_SIZE` | Giới hạn dung lượng ảnh (byte) | `5242880` |
| `REDIS_URL` | Chuỗi kết nối Redis | `redis://localhost:6379` |

### `client/.env`

| Biến | Mô tả | Mặc định |
|------|-------|----------|
| `VITE_API_BASE_URL` | Base URL của API | `http://localhost:3000/api/v1` |

---

## Dữ liệu seed

`npm run prisma:seed` (idempotent) tạo:

- **7 danh mục**: món nước, món mặn, bánh & ăn vặt, món chay, bữa sáng, tráng miệng & đồ uống, món Âu.
- **13 tag**: món chay, thuần chay, eat clean, dưới 30 phút, không sữa, không gluten, món Hà Nội, món Huế, món Nam Bộ, món miền Tây, món Âu, món Ý, món Pháp.
- **130 món** (100 món Việt + 30 món Âu) kèm nguyên liệu, bước nấu và ảnh cover.
- Tài khoản demo: `seed@bepnha.local` / `seed-password-change-me` (role `EDITOR`) và một thử thách đang diễn ra.

> Dữ liệu seed chỉ dùng cho phát triển local. Không dùng dữ liệu giả làm dữ liệu thật sau khi API đã có.

---

## Ảnh & Cloudinary

Backend ký upload theo `purpose` để mỗi loại ảnh nằm trong folder riêng:

```text
recipe-community/
  recipes/<userId>/       # ảnh cover và gallery công thức
  cooksnaps/<userId>/     # ảnh cooksnap
  avatars/<userId>/       # avatar người dùng
  challenges/<userId>/    # banner thử thách
  banners/<userId>/       # ảnh banner biên tập
  seed/dishes/            # ảnh món ăn của seed, public_id = slug
```

`POST /api/v1/media/signature` trả `folder` + `public_id`; client phải gửi lại đúng hai tham số này khi upload lên Cloudinary.

Cập nhật ảnh món ăn của seed (nguồn Wikimedia Commons, lưu manifest để seed chạy offline):

```bash
cd server
node --env-file=.env prisma/fetch-dish-images.mjs                 # chỉ tải ảnh còn thiếu
node --env-file=.env prisma/fetch-dish-images.mjs --refresh       # tải lại toàn bộ
node --env-file=.env prisma/fetch-dish-images.mjs --only=pho-bo   # một vài món
```

Worker dọn ảnh mồ côi: `npm run worker:media-cleanup --workspace server` (hoặc service `media-cleanup-worker` trong `docker-compose.yml`).

---

## Kiểm thử & chất lượng

```bash
npm run lint              # ESLint cho client + server
npm run build             # build production client (Vite)
npm test                  # 68 test: 66 pass, 2 skip (Redis, Cloudinary integration)
npm run test:redis        # integration test Redis (cần Docker Redis)
npm run prisma:validate   # kiểm tra schema Prisma
```

- `npm test` dùng `server/.env.example` và `server/test.env`; Redis bị tắt trong test để rate-limit chạy trong từng process, tránh chia sẻ counter giữa các file test song song.
- `npm run test:redis` kiểm tra kết nối, phiên bản, bộ nhớ và eviction policy `allkeys-lru` (đổi đích bằng `REDIS_URL`).

---

## Tổng quan API

Tất cả endpoint dùng prefix `/api/v1`, response `{ data, meta, error }`.

```text
# Auth
POST   /auth/register            POST   /auth/login
POST   /auth/refresh             POST   /auth/logout
POST   /auth/logout-all          GET    /auth/me
POST   /auth/change-password

# Recipes
GET    /recipes                  POST   /recipes
GET    /recipes/suggestions      GET    /recipes/:slug
PATCH  /recipes/:id              DELETE /recipes/:id
POST   /recipes/:id/publish      POST   /recipes/:id/view
POST   /recipes/:id/report

# Taxonomy & SEO
GET    /categories  GET /tags    GET /trending-keywords
GET    /sitemap.xml  GET /sitemap-:page.xml  GET /robots.txt

# Bookmarks & collections
POST   /recipes/:id/bookmark     DELETE /recipes/:id/bookmark
GET    /me/bookmarks             GET    /me/collections
GET    /collections/:id          POST   /collections
PATCH  /collections/:id          DELETE /collections/:id

# Cooksnaps & comments
GET    /recipes/:id/cooksnaps    POST   /recipes/:id/cooksnaps
DELETE /cooksnaps/:id            GET    /recipes/:id/comments
POST   /recipes/:id/comments      DELETE /comments/:id

# Follow & feed
POST   /users/:id/follow         DELETE /users/:id/follow
GET    /users/:username          GET    /me/feed

# Challenges
GET    /challenges               GET    /challenges/:id
POST   /challenges               PATCH  /challenges/:id
DELETE /challenges/:id           POST   /challenges/:id/entries
DELETE /challenges/:id/entries/:entryId

# Moderation & admin
POST   /moderation/:targetType/:id/report
GET    /moderation/reports       POST   /moderation/reports/:id/resolve
GET    /moderation/review-queue  POST   /moderation/recipes/:id/review
PATCH  /moderation/recipes/:id/featured
GET    /admin/users              PATCH  /admin/users/:id
GET    /admin/content-dashboard  GET    /admin/audit-logs

# Media, notification, banner
POST   /media/signature          GET    /me/notifications
PATCH  /me/notifications/:id/read  POST /me/notifications/read-all
GET    /banners                  GET    /editorial/banners
POST   /editorial/banners        PATCH  /editorial/banners/:id
DELETE /editorial/banners/:id
```

Mã lỗi HTTP dùng: `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`.

---

## Quy ước phát triển

- Mọi thay đổi schema đi qua **Prisma migration**; không dùng `prisma db push` cho production.
- Không lưu binary ảnh trong PostgreSQL.
- Kiểm tra authentication, permission và ownership ở backend cho mọi resource.
- Validate toàn bộ body / params / query; dùng transaction cho thao tác nhiều bảng.
- API lỗi trả `error.code` ổn định, không trả stack trace trong production.
- Frontend không dùng mock data sau khi API đã có; mỗi request async có loading / empty / error / success state.
- Route chỉ khai báo endpoint; controller xử lý request/response; service xử lý nghiệp vụ.
- Commit theo từng chức năng, message theo Conventional Commits, ví dụ:
  - `feat(auth): add email registration`
  - `feat(recipes): add recipe draft creation`
  - `fix(recipes): validate recipe ownership`

---

<p align="center"><i>Xây dựng với mục tiêu một cộng đồng nấu ăn có nội dung đáng tin cậy và an toàn.</i></p>
