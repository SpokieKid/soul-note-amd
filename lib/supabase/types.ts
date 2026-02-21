/**
 * [INPUT]: Generated from Supabase schema (manually maintained until supabase gen types is set up)
 * [OUTPUT]: Exports Database type for Supabase client type safety
 * [POS]: Type definitions matching schema.sql, used by all Supabase operations
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          nickname: string | null;
          avatar_url: string | null;
          is_activated: boolean;
          is_premium: boolean;
          premium_until: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          nickname?: string | null;
          avatar_url?: string | null;
          is_activated?: boolean;
          is_premium?: boolean;
          premium_until?: string | null;
        };
        Update: {
          nickname?: string | null;
          avatar_url?: string | null;
          is_activated?: boolean;
          is_premium?: boolean;
          premium_until?: string | null;
        };
      };
      invitation_codes: {
        Row: {
          id: string;
          code: string;
          max_uses: number;
          used_count: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          max_uses?: number;
          used_count?: number;
          is_active?: boolean;
        };
        Update: {
          code?: string;
          max_uses?: number;
          used_count?: number;
          is_active?: boolean;
        };
      };
      diary_entries: {
        Row: {
          id: string;
          user_id: string;
          content: string;
          source: string;
          mood: string | null;
          mood_score: number | null;
          word_count: number | null;
          embedding: string | null;
          tags: string[];
          images: string[];
          weather: string | null;
          location: string | null;
          written_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          content: string;
          source?: string;
          mood?: string | null;
          mood_score?: number | null;
          word_count?: number | null;
          embedding?: string | null;
          tags?: string[];
          images?: string[];
          weather?: string | null;
          location?: string | null;
          written_at?: string;
        };
        Update: {
          content?: string;
          mood?: string | null;
          mood_score?: number | null;
          word_count?: number | null;
          embedding?: string | null;
          tags?: string[];
          images?: string[];
          weather?: string | null;
          location?: string | null;
          written_at?: string;
        };
      };
      checkins: {
        Row: {
          id: string;
          user_id: string;
          question: string | null;
          answer: string | null;
          mood: string | null;
          gratitude: string | null;
          streak_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          question?: string | null;
          answer?: string | null;
          mood?: string | null;
          gratitude?: string | null;
          streak_count?: number;
        };
        Update: {
          question?: string | null;
          answer?: string | null;
          mood?: string | null;
          gratitude?: string | null;
          streak_count?: number;
        };
      };
      ai_personas: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          system_prompt: string;
          avatar_url: string | null;
          emoji: string;
          is_preset: boolean;
          creator_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          system_prompt: string;
          avatar_url?: string | null;
          emoji?: string;
          is_preset?: boolean;
          creator_id?: string | null;
        };
        Update: {
          name?: string;
          description?: string | null;
          system_prompt?: string;
          avatar_url?: string | null;
          emoji?: string;
        };
      };
      conversations: {
        Row: {
          id: string;
          user_id: string;
          persona_id: string | null;
          title: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          persona_id?: string | null;
          title?: string | null;
        };
        Update: {
          persona_id?: string | null;
          title?: string | null;
          updated_at?: string;
        };
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: "user" | "assistant";
          content: string;
          referenced_diary_ids: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          role: "user" | "assistant";
          content: string;
          referenced_diary_ids?: string[];
        };
        Update: {
          content?: string;
          referenced_diary_ids?: string[];
        };
      };
      achievements: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          unlocked_at: string;
          shared: boolean;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: string;
          shared?: boolean;
        };
        Update: {
          shared?: boolean;
        };
      };
    };
    Functions: {
      match_diary_entries: {
        Args: {
          query_embedding: string;
          match_threshold?: number;
          match_count?: number;
          p_user_id?: string;
        };
        Returns: {
          id: string;
          content: string;
          mood: string | null;
          written_at: string;
          similarity: number;
        }[];
      };
      redeem_invitation_code: {
        Args: {
          p_code: string;
          p_user_id: string;
        };
        Returns: boolean;
      };
    };
  };
}
