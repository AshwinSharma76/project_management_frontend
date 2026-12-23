# Project Management Frontend

Production-ready React + Vite + TypeScript frontend starter.

## Requirements

- Node.js 20+
- npm 10+

## Getting Started

```bash
npm install
cp .env.example .env
npm run dev
```

## Local backend

Create `.env.localhost` (not committed) and start with `npm run dev:local`:

```bash
DEV_API_PROXY=http://localhost:8080
VITE_API_BASE_URL=/api/v1
VITE_AUTH_TOKEN_STORAGE_KEY=localAccessToken
VITE_AUTH_REFRESH_TOKEN_STORAGE_KEY=localRefreshToken
```

## Scripts

- `npm run dev` — Start the Vite development server
- `npm run dev:local` — Same, but with the backend on `http://localhost:8080` (needs `.env.localhost`, see below)
- `npm run build` — Type-check and build for production
- `npm run preview` — Preview the production build locally
- `npm run typecheck` — Run TypeScript type checking without emitting files
- `npm run lint` — Run ESLint
- `npm run lint:fix` — Auto-fix ESLint issues
- `npm run format` — Format files with Prettier
- `npm run format:check` — Verify formatting with Prettier

## Project Structure

```text
src/
  assets/          Static assets
  components/
    common/        Shared app-level components (ErrorBoundary, etc.)
    ui/            Reusable UI primitives
  config/          Environment and app configuration
  features/        Domain feature modules
  hooks/           Reusable custom hooks
  layouts/         Page layout shells
  pages/           Route-level pages
  routes/          Routing setup
  services/        API clients and external services
  styles/          Global styles and design tokens
  types/           Shared TypeScript types
  utils/           Pure utility helpers
```
"# project_management_frontend" 
