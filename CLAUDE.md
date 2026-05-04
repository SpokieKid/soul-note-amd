# 灵记 (LingJi) - AI 灵魂日记
Next.js 15 + TypeScript + Tailwind CSS + Supabase (pgvector) + OpenRouter + Vercel + SwiftUI (iOS)

> `local/` 是 `feat/ryzen-ai-localsoul` 参赛分支专属的本地端 workspace（Node CLI / 后续 Tauri 壳）。
> 它**不进** Web (Vercel) 与 Capacitor (iOS / Android) 构建产物——独立 `package.json`、独立依赖、`tsconfig` 互不引用。
> 改动云端流水线时无需理会 `local/`；改动本地端时见 [local/CLAUDE.md](./local/CLAUDE.md)。

<directory>
app/ - Next.js App Router (pages + API routes)
  (auth)/login/ - Email + password login/signup page
  (auth)/forgot-password/ - Password reset step 1 (enter email, send recovery link)
  (auth)/reset-password/ - Password reset step 2 (enter new password after email callback)
  (auth)/activate/ - Invitation code entry (gate between signup and full access)
  auth/callback/ - Server route: exchanges Supabase auth code for session (email link handler)
  (main)/ - Main app pages (bottom tabs mobile, sidebar desktop)
  (main)/page.tsx - Dashboard (dynamic: greeting, streak, recent diaries, weekly mood)
  (main)/diary/ - Diary list + /new (editor) + /[id] (detail/edit/delete)
  (main)/chat/ - Conversation list (history) + /new (new chat) + /[id] (resume chat)
  (main)/checkin/ - Daily check-in (mood, gratitude, streak, calendar heatmap)
  (main)/profile/ - User profile (account info, Soul Letter referral, diary export, logout, account deletion)
  (main)/insights/ - Data insights (mood distribution, writing stats, activity heatmap)
  api/diary/ - Diary CRUD + auto-vectorization (route.ts + [id]/route.ts + from-chat/route.ts)
  api/chat/ - Streaming AI chat with RAG pipeline + conversations CRUD
  api/checkin/ - Daily check-in (GET today+streak, POST create)
  api/insights/ - Aggregated stats (mood trends, word counts, activity)
  api/persona/ - AI persona CRUD (presets + custom)
  api/profile/ - User profile (GET info, DELETE account) + /export (diary JSON download)
  api/activate/ - Invitation code validation + profile activation (code's plan_type → trial/paid/referral_trial)
  api/trial/ - GET trial status (plan, diary/chat usage vs limits)
  api/referral/ - Soul Letter referral system (POST generate, GET codes)
  api/cards/ - Soul portrait card data generation
  cards/ - Card generation + sharing page
  letter/[code]/ - Public Soul Letter landing page for referral recipients
components/ - React components
  ui/ - 11 components: Button, Input, Textarea, Tag, Avatar, Badge, MoodSelector, DiaryCard, MessageBubble, PersonaCard, StatCard
  chat/ - ChatView + SaveToDiarySheet + PersonaCreatorSheet (shared chat UI with streaming + personas + custom persona creation + trial limits + save-to-diary)
  trial/ - Trial system UI (TrialWelcomeModal, TrialProgressBar, TrialLimitModal)
  cards/ - Shareable card components (SoulPortraitCard, SoulLetterCard)
  analytics-provider.tsx - GA4 initialization + automatic page_view tracking on route change
lib/ - Core business logic
  supabase/client.ts - Browser-side Supabase client factory
  supabase/server.ts - Server-side Supabase client factory
  supabase/types.ts - Database type definitions
  supabase/schema.sql - Core database schema (tables + RLS + seed data + invitation codes)
  supabase/schema-vector.sql - pgvector setup (run AFTER enabling extension)
  supabase/schema-trial.sql - Trial system columns (profiles.plan + trial_chat_used)
  supabase/schema-referral.sql - Referral system (plan CHECK extension + referral_events + invitation_codes columns)
  trial.ts - Trial logic (limits, status check, usage tracking) — handles trial/paid/referral_trial plans
  referral-code.ts - Poetic invitation code generator (灵-XX-NN format)
  soul-insight.ts - AI soul insight from diary mood patterns (privacy-safe)
  use-keyboard-height.ts - Reusable hook: visualViewport keyboard height detection (Android + iOS)
  openrouter.ts - OpenRouter API wrapper (chatCompletion + createEmbedding)
  embedding.ts - Vectorization pipeline (diary → pgvector)
  retrieval.ts - RAG retrieval (pgvector similarity search)
  card-generator.ts - html-to-image card generation + save to gallery
  share.ts - Xiaohongshu share flow (save + copy caption)
  analytics.ts - GA4 wrapper (initGA, trackPageView, trackEvent) — proxied through /ga to bypass GFW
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

5 services power the entire product:
- **Supabase**: Auth (email+password) + PostgreSQL + pgvector + Storage
- **Next.js**: Frontend (React) + Backend (API Routes) in one framework
- **OpenRouter**: AI gateway for embedding + chat models
- **Vercel**: Deployment (frontend + serverless API)
- **Google Analytics (GA4)**: User analytics, proxied via Next.js rewrites (/ga/*) to bypass GFW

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

Trial Activation → POST /api/activate (with trial-type invitation code) →
  1. redeem_invitation_code RPC → is_activated = true
  2. Read code's plan_type → set profiles.plan = 'trial'
  3. User enters app with limits: 10 diaries, 20 chats
  4. API routes check limits before create (403 TRIAL_LIMIT on exceed)
  5. Frontend shows TrialProgressBar + TrialLimitModal on hit

Chat → Diary → POST /api/diary/from-chat →
  1. Fetch all messages for conversation (verify ownership)
  2. AI summarizes conversation into first-person diary prose + mood
  3. Client shows bottom sheet for review/edit
  4. POST /api/diary with source='chat' + source_conversation_id

Soul Portrait → POST /api/cards →
  1. Fetch all user diaries (limit 50)
  2. Send to OpenRouter with analysis prompt
  3. Parse structured JSON (oneLiner, traits, piercingQuote)
  4. Client renders SoulPortraitCard → html-to-image → share

灵签 (Soul Token) → POST /api/referral/generate →
  1. Paid user gate + monthly limit check (5/month)
  2. generateSoulInsight(): fetch recent moods → OpenRouter → poetic one-liner
  3. generatePoeticCode(): random 灵-[4 chars]-[2 digits] code
  4. INSERT invitation_codes (plan_type='referral_trial', expires_at=72h)
  5. Client renders SoulLetterCard → html-to-image → share to WeChat/Xiaohongshu
  6. Friend opens /letter/[code] → sees soul insight + code → signs up → activates
  7. Activation sets plan='referral_trial' + referral_expires_at = now + 7 days
```

## Setup

1. Create Supabase project
2. Run `lib/supabase/schema.sql` in SQL Editor (core tables)
3. Enable pgvector: Database → Extensions → search "vector" → Enable
4. Run `lib/supabase/schema-vector.sql` in SQL Editor (embeddings)
5. Run `lib/supabase/schema-trial.sql` in SQL Editor (trial system)
6. Run `lib/supabase/schema-referral.sql` in SQL Editor (referral system)
7. Copy `.env.local.example` to `.env.local`, fill in keys
8. `npm install && npm run dev`
