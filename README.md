# Bếp Nhà — Community Recipe Platform

Bếp Nhà is a responsive community website for discovering, saving, sharing, and cooking recipes at home. It brings together Vietnamese and international dishes, everyday meals, vegetarian and vegan options, and healthy recipes with real food photography. Its community loop is simple: discover a recipe, cook it, share a Cooksnap, and help others find their next meal.

## Features

### Languages

- The interface supports Vietnamese and English, with a language selector in the header.
- On first visit, Bếp Nhà follows the browser's preferred language when it is Vietnamese; otherwise it starts in English. A manual choice is saved in the browser and takes precedence on later visits.
- Dates and accessible labels follow the selected language. Community-authored recipe content remains in its original language.

### Accounts and profiles

- Register and sign in with an email address or username.
- Short-lived access tokens and revocable, rotating refresh-token sessions; sign out from one or all devices.
- Public profiles with biography, recipes, Cooksnaps, public collections, and follower/following lists.
- Account settings for profile details and password changes.

### Recipes

- Create, edit, save drafts, and submit recipes for editorial review.
- Recipes include a cover photo, optional gallery, ingredients, cooking steps, timing, servings, difficulty, categories, and tags.
- Public, private, and unlisted visibility, with ownership and role checks enforced by the API.
- Editorial review actions include approval, rejection, and revision requests with notes and audit history.
- Recipe pages support serving-size scaling, printing, sharing, reporting, and valid view counts.
- A full-screen, step-by-step cooking mode at `/cong-thuc/:slug/nau` with a scaled ingredient drawer, a kitchen timer that survives hidden tabs, progress saved on the device, and a Cooksnap shortcut when the dish is done.

### Search and discovery

- Search recipe titles, descriptions, ingredients, categories, and tags in Vietnamese with or without diacritics.
- Search suggestions, pagination, and sorting by newest, popularity, or Cooksnap activity.
- Filters for category, tags, cooking time, ingredients, dietary preferences, and recipes with Cooksnaps.
- Visitors enter at `/` (formerly `/gioi-thieu`) and select “Khám phá” to reach the home page at `/trang-chu`. The landing page tells the discover → cook → Cooksnap loop with interactive phở bò, bún chả and cơm tấm examples, a direct link to bánh xèo and reduced motion support. Each visit attempts autoplay. Muting applies for the current visit. When the browser blocks playback, a hint invites the visitor to tap anywhere to start the music. On phones, the illustration adapts to the space above the recipe controls, search stays visible above the keyboard, and rotation preserves the current scene. Manual scenes use a soft instrumental loop and kitchen sounds, while autoplay uses the original 18-second film audio. Its community link opens `/gioi-thieu/cong-dong` with public recipe, challenge, category, and tag data.
- Homepage sections for featured, recent, vegetarian, eat-clean, popular, and most-saved recipes, trending searches, and editorial banners.

### Community

- Bookmark recipes and organize them into public or private collections.
- Share a Cooksnap photo and optional note for a recipe you cooked.
- Comment and reply to a recipe discussion.
- Follow cooks and browse a feed of recipes and Cooksnaps, with discovery content when you have not followed anyone yet.
- Join active editor- or admin-created cooking challenges.
- Receive in-app notifications for community activity and editorial updates.

### Moderation and administration

- Report recipes, comments, and Cooksnaps for moderator review.
- Moderation queue with dismiss, hide, and restore actions recorded in the audit log.
- Editors manage recipe review, categories, tags, featured content, and scheduled homepage banners.
- Administrators manage accounts, roles, account status, warnings, temporary suspensions, and content records.

### SEO and responsive design

- Slug-based recipe URLs, page metadata, canonical URLs, Open Graph metadata, and Recipe structured data.
- `sitemap.xml`, paginated sitemap files for large catalogs, and `robots.txt`.
- Responsive layouts for phones, tablets, and desktop; recipe images include alt text and lazy loading.

## Technology

| Layer | Technology |
| --- | --- |
| Web client | React, JavaScript, Vite, React Router |
| API | Node.js, Express.js (ES modules) |
| Database | PostgreSQL 16, Prisma ORM |
| Search | PostgreSQL full-text search, `pg_trgm`, `unaccent` |
| Image storage | Cloudinary signed uploads; metadata stored in PostgreSQL |
| Cache and rate limiting | Redis, with an in-memory fallback |
| Background work | Media cleanup worker |
| Repository | npm workspaces (`client` and `server`) |

The application is a modular monolith. The client calls a REST API under `/api/v1`; server code follows a route → controller → service → validator/repository structure. API responses use `{ data, meta, error }` with stable error codes. Image binaries are stored in object storage, not PostgreSQL.

## Repository layout

```text
client/                 React and Vite application
  src/                  Components, pages, features, API services, hooks, styles
server/                 Express API
  src/                  Routes, controllers, services, validators, middleware, workers
  prisma/               Prisma schema, migrations, seed scripts, dish data
  test/                 API and service tests
docker-compose.yml      PostgreSQL, Redis, and media cleanup worker
Dockerfile.worker       Media cleanup worker image
package.json            npm workspaces and root scripts
```

## Requirements

- Node.js 20 or later and npm 10 or later.
- Docker Desktop (or another Docker-compatible runtime) for local PostgreSQL and Redis.
- A Cloudinary account for live image uploads. Most local development can use the example configuration without uploading images.

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create local environment files:

   ```bash
   # Windows
   copy server\.env.example server\.env
   copy client\.env.example client\.env

   # macOS/Linux
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

   Set the database and JWT values in `server/.env`. Add Cloudinary credentials when testing real uploads. Never commit `.env` files or real secrets.

3. Start PostgreSQL and Redis:

   ```bash
   docker compose up -d postgres redis
   ```

4. Generate the Prisma client, validate the schema, apply migrations, and seed local data:

   ```bash
   npm run prisma:generate
   npm run prisma:validate
   npm run prisma:migrate
   npm run prisma:seed
   ```

5. Start the API and web client in separate terminals:

   ```bash
   npm run dev:server   # API at http://localhost:3000/api/v1
   npm run dev:client   # Web app at http://localhost:5173
   ```

Health endpoints: `GET /api/v1/health` and `GET /api/v1/health/redis`.

If the API cannot listen on port 3000 (`EADDRINUSE` or `EACCES`), another process is using it or the OS reserves it; on Windows, Hyper-V/WinNAT can reserve ranges that include 3000 (`netsh int ipv4 show excludedportrange protocol=tcp`). Set `PORT` in `server/.env` and `VITE_API_BASE_URL` in `client/.env` to a free port such as 4000.

Tests use a separate `recipe_community_test` database (see `server/test.env`); `npm test` applies migrations to it first and refuses to run against a database whose name does not end in `_test`.

The local seed includes an editor account (`seed@bepnha.local` / `seed-password-change-me`), sample categories and tags, recipes, and an active challenge. These credentials and records are for local development only; change the password and do not use seed data as production content.

## Environment variables

### Server (`server/.env`)

| Variable | Purpose | Default or note |
| --- | --- | --- |
| `NODE_ENV` | Runtime mode | `development` |
| `PORT` | API port | `3000` |
| `CORS_ORIGIN` | Allowed client origin | `http://localhost:5173` |
| `PUBLIC_SITE_URL` | Public canonical, sitemap, and robots origin | Falls back to `CORS_ORIGIN` |
| `DATABASE_URL` | PostgreSQL connection string | Required |
| `JWT_ACCESS_SECRET` | Access-token signing secret | Required |
| `JWT_REFRESH_SECRET` | Refresh-token signing secret | Required |
| `JWT_ACCESS_EXPIRES_IN` | Access-token lifetime | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh-token lifetime | `30d` |
| `AUTH_COOKIE_NAME` | Refresh-token cookie name | `recipe_refresh_token` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud | Required for real media uploads |
| `CLOUDINARY_API_KEY` | Cloudinary API key | Required for real media uploads |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | Required for real media uploads |
| `CLOUDINARY_MAX_FILE_SIZE` | Upload limit in bytes | `5242880` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |

### Client (`client/.env`)

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | API base URL | `http://localhost:3000/api/v1` |

## Images and seed data

User-uploaded images are uploaded directly to Cloudinary using signed upload parameters. The API stores ownership and lifecycle metadata in `media_assets`. Upload purposes use separate folders, including recipes, Cooksnaps, avatars, challenges, and editorial banners. Seed dish images live under `recipe-community/seed/dishes`.

The seed reads the checked-in `server/prisma/data/dish-images.json` manifest, so seeding does not need to download images. A dish can have one cover and up to six gallery images. The fetch script keeps the existing cover and uploads curated gallery files from `GALLERY_FILES` in `server/prisma/fetch-dish-images.mjs`; add only Commons photos that clearly show the dish. To fetch or refresh Wikimedia Commons images (requires Cloudinary credentials), run from `server`:

```bash
node --env-file=.env prisma/fetch-dish-images.mjs
node --env-file=.env prisma/fetch-dish-images.mjs --refresh
node --env-file=.env prisma/fetch-dish-images.mjs --only=pho-bo
```

The manifest records each cover and gallery image's source, author, and license. Gallery files use stable Cloudinary IDs such as `pho-bo-gallery-1`, and running the fetch script and seed again updates the same assets and recipe gallery rows. The media cleanup worker can run with `npm run worker:media-cleanup --workspace server` or through Docker Compose.

## Quality checks

```bash
npm run lint
npm test
npm run build
npm run prisma:validate
npm run test:redis       # optional; requires Redis
```

Cloudinary integration tests require credentials and may skip when they are not configured. Redis-backed tests require a running Redis service.

## API overview

All endpoints use the `/api/v1` prefix and the `{ data, meta, error }` response envelope.

```text
Authentication       /auth/register, /auth/login, /auth/refresh, /auth/logout,
                     /auth/logout-all, /auth/me, /auth/change-password
Recipes              /recipes, /recipes/suggestions, /recipes/:slug,
                     /recipes/:id/publish, /recipes/:id/view
Recipe finder        /recipes/pantry, /recipes/random
Search and SEO       /categories, /tags, /trending-keywords, /sitemap.xml,
                     /sitemap-:page.xml, /robots.txt
Bookmarks            /recipes/:id/bookmark, /me/bookmarks
Collections          /me/collections, /collections/:id
Cooksnaps/comments   /recipes/:id/cooksnaps, /recipes/:id/comments,
                     /cooksnaps/:id, /comments/:id
Ratings              /recipes/:id/rating (GET, PUT, DELETE)
Profiles and feed    /users/:username, /users/:username/badges,
                     /users/:id/follow, /me/feed
Challenges           /challenges, /challenges/:id, /challenges/:id/entries
Moderation           /moderation/reports, /moderation/review-queue,
                     /moderation/recipes/:id/review
Administration       /admin/users, /admin/content-dashboard, /admin/audit-logs
Media and notifications  /media/signature, /me/notifications
Editorial banners    /banners, /editorial/banners
```

## Development conventions

- Make database changes through Prisma Migrate; do not use `prisma db push` for production.
- Validate request bodies, parameters, and query strings on the server; enforce authentication, role, and ownership checks in the API.
- Keep business logic in services and use transactions for multi-record operations.
- Preserve stable API error codes and never expose production stack traces or sensitive authentication data.
- Handle loading, empty, error, and success states for asynchronous client requests.
- Commit coherent changes in small units using Conventional Commits, for example `feat(recipes): add recipe draft creation` or `fix(recipes): validate recipe ownership`.

---

*Built to support a welcoming cooking community with useful recipes and trustworthy content.*


## Continuous integration

GitHub Actions checks pushes to main and feature branches, plus pull requests to dev or main. CI validates Prisma, lint, client tests and build, production dependencies, PostgreSQL and Redis integration tests, Compose and three Docker builds. Render deploys main independently. The dev branch runs CI through its staging CD workflow.

## Render production

The [Bếp Nhà production site](https://whattoeattoday-app.onrender.com) runs on Render Free in Singapore. Render deploys every push to `main`, including merged pull requests. Check the deployed commit and health in Render after each release. To roll back application changes, revert the merge on `main` and verify that the previous code supports the current database schema. The settings in `render.production.yaml` document the standalone service. Do not apply the template on top of an existing service.

The legacy Render services `bepnha-vn` and `bepnha-production` redirect GET and HEAD links with HTTP 308, preserving paths and queries. They serve their own health checks and reject writes. They skip migrations and do not connect to Neon. Keep both services available for old links.

Set two distinct random JWT secrets (at least 32 characters each) in Render. Set `DATABASE_URL` to the pooled Neon URL and `DATABASE_URL_UNPOOLED` to the direct URL for the same production database, both with TLS. Never reuse staging credentials. Configure the Cloudinary variables separately for image uploads.

The startup script runs `prisma migrate deploy` before serving the built client and API on the Render origin. It never seeds data. Check `/`, `/trang-chu`, `/api/v1/health` and `/api/v1/recipes` after deployment.

### PostgreSQL 18 recovery for a fresh database

On the first Neon deployment, PostgreSQL restricted the search path while building indexes. Migration `20261014020000_search_extensions` failed with SQLSTATE 42883 for `unaccent(unknown, text)`. The original migration file remains unchanged.

If this exact failure recurs on a new empty database, check the migration log and confirm that the failed transaction left no function or indexes. Verify that the extensions will live in `public`. Run the six statements from that migration in one transaction, changing only the function body to `SELECT public.unaccent('public.unaccent'::regdictionary, $1)`. Verify all three indexes are valid and that `SELECT immutable_unaccent('Bếp Nhà')` returns `Bep Nha`. Only after verification, use the direct connection from the server directory to run `npx prisma migrate resolve --applied 20261014020000_search_extensions`, then resume `npx prisma migrate deploy`. Check `npx prisma migrate status` before routing traffic. Do not reset or seed production.
