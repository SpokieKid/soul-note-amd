# 灵记 (LingJi) - AI 灵魂日记
Next.js 15 + TypeScript + Tailwind CSS + Supabase (pgvector) + OpenRouter + Vercel + SwiftUI (iOS)

<directory>
app/ - Next.js App Router (pages + API routes)
  (auth)/login/ - Email + password login/signup page
  (auth)/activate/ - Invitation code entry (gate between signup and full access)
  (main)/ - Main app pages (bottom tabs mobile, sidebar desktop)
  (main)/page.tsx - Dashboard (dynamic: greeting, streak, recent diaries, weekly mood)
  (main)/diary/ - Diary list + /new (editor) + /[id] (detail/edit/delete)
  (main)/chat/ - Conversation list (history) + /new (new chat) + /[id] (resume chat)
  (main)/checkin/ - Daily check-in (mood, gratitude, streak, calendar heatmap)
  (main)/profile/ - User profile (account info, diary export, logout, account deletion)
  (main)/insights/ - Data insights (mood distribution, writing stats, activity heatmap)
  api/diary/ - Diary CRUD + auto-vectorization (route.ts + [id]/route.ts)
  api/chat/ - Streaming AI chat with RAG pipeline + conversations CRUD
  api/checkin/ - Daily check-in (GET today+streak, POST create)
  api/insights/ - Aggregated stats (mood trends, word counts, activity)
  api/persona/ - AI persona CRUD (presets + custom)
  api/profile/ - User profile (GET info, DELETE account) + /export (diary JSON download)
  api/activate/ - Invitation code validation + profile activation
  api/cards/ - Soul portrait card data generation
  cards/ - Card generation + sharing page
components/ - React components
  ui/ - 11 components: Button, Input, Textarea, Tag, Avatar, Badge, MoodSelector, DiaryCard, MessageBubble, PersonaCard, StatCard
  chat/ - ChatView component (shared chat UI with streaming + personas)
  cards/ - Shareable card components (SoulPortraitCard)
lib/ - Core business logic
  supabase/client.ts - Browser-side Supabase client factory
  supabase/server.ts - Server-side Supabase client factory
  supabase/types.ts - Database type definitions
  supabase/schema.sql - Core database schema (tables + RLS + seed data + invitation codes)
  supabase/schema-vector.sql - pgvector setup (run AFTER enabling extension)
  openrouter.ts - OpenRouter API wrapper (chatCompletion + createEmbedding)
  embedding.ts - Vectorization pipeline (diary → pgvector)
  retrieval.ts - RAG retrieval (pgvector similarity search)
  card-generator.ts - html-to-image card generation + save to gallery
  share.ts - Xiaohongshu share flow (save + copy caption)
  native-bridge.ts - JS bridge for iOS WKWebView (isNativeApp, haptic, share, auth sync)
middleware.ts - Auth middleware (redirect unauthed → /login, authed → /)
global.d.ts - TypeScript declarations for iOS WKWebView bridge (window.webkit)
public/ - Static assets (PWA manifest, icons, service worker)
llmsrc/ - Product documentation (product_req.md, product_design.md)
ios/ - Native iOS app shell (SwiftUI + WKWebView, see ios/CLAUDE.md)
</directory>

<config>
CLAUDE.md - Project constitution
package.json - Dependencies and scripts
next.config.ts - Next.js configuration
tsconfig.json - TypeScript configuration
postcss.config.mjs - PostCSS (Tailwind v4)
middleware.ts - Supabase auth route protection
.env.local.example - Environment variable template
</config>

## Architecture

4 services power the entire product:
- **Supabase**: Auth (email+password) + PostgreSQL + pgvector + Storage
- **Next.js**: Frontend (React) + Backend (API Routes) in one framework
- **OpenRouter**: AI gateway for embedding + chat models
- **Vercel**: Deployment (frontend + serverless API)

## Design System

Colors: cream (#FFFDF7), peach (#FF8A8A), lavender (#9B7AFF), mint (#93C293)
Font: LXGW WenKai (display) + PingFang SC (body)
Radius: 8-24px, warm shadows, paper texture aesthetic
8 moods: happy/calm/grateful/excited/anxious/sad/angry/tired

## Commands

```bash
npm run dev      # Start dev server (Turbopack)
npm run build    # Production build
npm run lint     # ESLint check
```

## Data Flow

```
Diary Write → POST /api/diary → Supabase INSERT → async embedAndStore()
  embedAndStore: content → OpenRouter Embedding → pgvector UPDATE

AI Chat → POST /api/chat →
  1. Get persona system_prompt
  2. searchDiaries(userId, message) → pgvector similarity search
  3. Assemble: system_prompt + diary context + history + user message
  4. OpenRouter chat stream → SSE response

Daily Checkin → POST /api/checkin →
  1. Check no duplicate today
  2. Calculate streak from yesterday's checkin
  3. INSERT mood + gratitude + streak_count

Soul Portrait → POST /api/cards →
  1. Fetch all user diaries (limit 50)
  2. Send to OpenRouter with analysis prompt
  3. Parse structured JSON (oneLiner, traits, piercingQuote)
  4. Client renders SoulPortraitCard → html-to-image → share
```

## Setup

1. Create Supabase project
2. Run `lib/supabase/schema.sql` in SQL Editor (core tables)
3. Enable pgvector: Database → Extensions → search "vector" → Enable
4. Run `lib/supabase/schema-vector.sql` in SQL Editor (embeddings)
5. Copy `.env.local.example` to `.env.local`, fill in keys
6. `npm install && npm run dev`
