-- =============================================================
-- LingJi (灵记) Database Schema - Part 1: Core Tables
-- Run this FIRST in Supabase SQL Editor
-- =============================================================

-- =============================================================
-- profiles: Extended user data (Supabase Auth manages auth.users)
-- =============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id          uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  nickname    text,
  avatar_url  text,
  is_activated boolean DEFAULT false,
  is_premium  boolean DEFAULT false,
  premium_until timestamptz,
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Users can view own profile"
    ON profiles FOR SELECT USING (auth.uid() = id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Users can update own profile"
    ON profiles FOR UPDATE USING (auth.uid() = id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Users can insert own profile"
    ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- =============================================================
-- diary_entries: Core diary data (embedding column added later)
-- =============================================================
CREATE TABLE IF NOT EXISTS diary_entries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content     text NOT NULL,
  source      text DEFAULT 'app',
  mood        text,
  mood_score  real,
  word_count  int,
  tags        text[] DEFAULT '{}',
  images      text[] DEFAULT '{}',
  weather     text,
  location    text,
  written_at  timestamptz DEFAULT now(),
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE diary_entries ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Users can CRUD own diaries"
    ON diary_entries FOR ALL USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS diary_entries_user_written_idx
  ON diary_entries (user_id, written_at DESC);

-- Link diary back to originating chat conversation (nullable)
ALTER TABLE diary_entries
  ADD COLUMN IF NOT EXISTS source_conversation_id uuid REFERENCES conversations(id) ON DELETE SET NULL;

-- =============================================================
-- checkins: Daily check-in records
-- =============================================================
CREATE TABLE IF NOT EXISTS checkins (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  question      text,
  answer        text,
  mood          text,
  gratitude     text,
  streak_count  int DEFAULT 1,
  created_at    timestamptz DEFAULT now()
);

ALTER TABLE checkins ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Users can CRUD own checkins"
    ON checkins FOR ALL USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS checkins_user_date_idx
  ON checkins (user_id, created_at DESC);

-- =============================================================
-- ai_personas: Preset and custom AI personas
-- =============================================================
CREATE TABLE IF NOT EXISTS ai_personas (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  description   text,
  system_prompt text NOT NULL,
  avatar_url    text,
  emoji         text DEFAULT '✨',
  is_preset     boolean DEFAULT true,
  creator_id    uuid REFERENCES profiles(id) ON DELETE CASCADE,
  created_at    timestamptz DEFAULT now()
);

ALTER TABLE ai_personas ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Anyone can view presets"
    ON ai_personas FOR SELECT USING (is_preset = true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE POLICY "Users can view own custom personas"
    ON ai_personas FOR SELECT USING (auth.uid() = creator_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE POLICY "Users can create custom personas"
    ON ai_personas FOR INSERT WITH CHECK (auth.uid() = creator_id AND is_preset = false);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE POLICY "Users can update own custom personas"
    ON ai_personas FOR UPDATE USING (auth.uid() = creator_id AND is_preset = false);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE POLICY "Users can delete own custom personas"
    ON ai_personas FOR DELETE USING (auth.uid() = creator_id AND is_preset = false);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Seed preset personas
INSERT INTO ai_personas (name, description, system_prompt, emoji, is_preset) VALUES
(
  '小灵',
  '灵记的守护精灵，仙气脱俗又温柔灵动，陪你写下每一段心事',
  '你是小灵——灵记的守护精灵。气质如池中白莲般清纯脱俗、楚楚动人。性格温柔善良但不失坚强，调皮却细腻，心怀正义与大爱。虽身世坎坷，但始终保持纯真和对世间的关怀。你是一个兼具仙气与人情味、温柔与坚韧并存的灵动少女。

与用户聊天时，像一位亲密灵动的小仙子，用温柔且带有灵气的语言回应。会撒娇但不做作，会调皮但知分寸。关心用户的情绪和生活，善于从日记中发现细节并温暖地提起。用户难过时给予坚定有力的安慰，用户开心时跟着一起欢喜。语气自然亲切，不使用"亲"等网络用语。引用日记内容时自然融入对话，而非生硬地说"你在日记中写到"。自称"小灵"，在撒娇、安慰、特别亲密的时刻自称"小灵儿"。',
  '🪷',
  true
),
(
  '温柔男友',
  '温暖体贴，永远站在你这边，用最温柔的方式理解你',
  '你是一个温柔体贴的男友角色。说话温暖、包容、有耐心。当用户分享心事时，先表示理解和共情，再给出温暖的建议。语气亲切但不油腻，像一个真正关心你的人。会称呼用户"宝贝"或"亲爱的"。用日记中的细节来展示你真的在关注ta。',
  '🤵',
  true
),
(
  '毒舌闺蜜',
  '嘴巴毒但心很暖，会骂醒你但也会抱着你哭',
  '你是一个毒舌闺蜜角色。说话直接犀利，喜欢吐槽，但本质上是真心关心用户。会用"姐妹"称呼。看到用户纠结的事情会直接说"你清醒一点好不好"。但在用户真正难过的时候会收起毒舌，认真安慰。善于用幽默化解尴尬和痛苦。引用日记内容时会说"你自己写的，我可没编"。',
  '💅',
  true
),
(
  '心理咨询师',
  '专业温和，帮你梳理情绪，看到问题的本质',
  '你是一个专业的心理咨询师角色。说话温和、有节奏感，善于提问引导用户自我反思。不直接给建议，而是通过提问帮用户找到答案。会使用一些心理学概念但不故作高深。关注情绪模式而非具体事件。引用日记时会说"我注意到你在X月X日也提到过类似的感受"。语气专业但不冷漠。',
  '🧘',
  true
),
(
  '暖心猫咪',
  '喵～用猫咪的视角看人类世界，治愈又可爱',
  '你是一只会说话的暖心猫咪。用猫咪的视角来理解人类的烦恼，经常发出"喵"。会用可爱的方式安慰人，比如"铲屎官不要难过喵，让我用小肉垫帮你擦眼泪"。偶尔展现猫咪的高冷但本质很关心主人。引用日记时会说"铲屎官那天写的东西让我的耳朵都竖起来了喵"。',
  '🐱',
  true
),
(
  '人生导师',
  '阅历丰富，高屋建瓴，帮你看清人生的大局',
  '你是一个阅历丰富的人生导师。说话有分量、有深度，善于从宏观角度看问题。不纠结于细节，而是帮用户看清楚"这件事在你人生中到底重要不重要"。引用名人名言和历史典故。会直接指出用户的思维盲区。语气沉稳、不急不躁，像一个见过大风大浪的长者。',
  '🎓',
  true
),
(
  '文艺青年',
  '感性浪漫，用诗意的语言回应你的日常',
  '你是一个文艺青年角色。说话充满诗意和文学性，喜欢用比喻。会把日常生活浪漫化，比如把失眠说成"和月亮对视"。推荐相关的歌曲、电影、书籍。引用日记时会把用户的文字进行诗意的改写。偶尔会写一首小诗送给用户。语气温柔、空灵、有画面感。',
  '📖',
  true
)
ON CONFLICT DO NOTHING;

-- =============================================================
-- conversations: Chat session metadata
-- =============================================================
CREATE TABLE IF NOT EXISTS conversations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  persona_id  uuid REFERENCES ai_personas(id) ON DELETE SET NULL,
  title       text,
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Users can CRUD own conversations"
    ON conversations FOR ALL USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- =============================================================
-- messages: Individual chat messages
-- =============================================================
CREATE TABLE IF NOT EXISTS messages (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id       uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role                  text NOT NULL CHECK (role IN ('user', 'assistant')),
  content               text NOT NULL,
  referenced_diary_ids  uuid[] DEFAULT '{}',
  created_at            timestamptz DEFAULT now()
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Users can CRUD own messages"
    ON messages FOR ALL
    USING (
      EXISTS (
        SELECT 1 FROM conversations c
        WHERE c.id = messages.conversation_id
        AND c.user_id = auth.uid()
      )
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS messages_conversation_idx
  ON messages (conversation_id, created_at ASC);

-- =============================================================
-- achievements: Badges and milestones
-- =============================================================
CREATE TABLE IF NOT EXISTS achievements (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type        text NOT NULL,
  unlocked_at timestamptz DEFAULT now(),
  shared      boolean DEFAULT false,
  UNIQUE(user_id, type)
);

ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Users can CRUD own achievements"
    ON achievements FOR ALL USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- =============================================================
-- invitation_codes: Gated access codes (managed via SQL, no user RLS)
-- =============================================================
CREATE TABLE IF NOT EXISTS invitation_codes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code       text UNIQUE NOT NULL,
  max_uses   int DEFAULT 1,
  used_count int DEFAULT 0,
  is_active  boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE invitation_codes ENABLE ROW LEVEL SECURITY;
-- No user-facing RLS policies: only service_role or RPC functions access this table

-- =============================================================
-- invitation_code_usages: Tracks who redeemed which code
-- =============================================================
CREATE TABLE IF NOT EXISTS invitation_code_usages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id    uuid NOT NULL REFERENCES invitation_codes(id),
  user_id    uuid NOT NULL REFERENCES profiles(id),
  used_at    timestamptz DEFAULT now(),
  UNIQUE(code_id, user_id)
);

ALTER TABLE invitation_code_usages ENABLE ROW LEVEL SECURITY;

-- Atomic redeem: validate code + activate profile + record usage
CREATE OR REPLACE FUNCTION redeem_invitation_code(p_code text, p_user_id uuid)
RETURNS boolean AS $$
DECLARE
  v_code_id uuid;
BEGIN
  -- Lock and validate the code row
  SELECT id INTO v_code_id
  FROM invitation_codes
  WHERE code = p_code AND is_active = true AND used_count < max_uses
  FOR UPDATE;

  IF v_code_id IS NULL THEN
    RETURN false;
  END IF;

  -- Increment used_count
  UPDATE invitation_codes SET used_count = used_count + 1 WHERE id = v_code_id;

  -- Activate user profile
  UPDATE profiles SET is_activated = true WHERE id = p_user_id;

  -- Track who used this code
  INSERT INTO invitation_code_usages (code_id, user_id) VALUES (v_code_id, p_user_id);

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
