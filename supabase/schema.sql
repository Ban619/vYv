-- ============================================================
-- vYv Anonymous Chat App — Supabase Database Schema
-- Run this in your Supabase Dashboard → SQL Editor
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- PROFILES TABLE
-- Stores anonymous user identities (codename + avatar color)
-- Created automatically on first sign-in via app
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  codename TEXT NOT NULL,
  avatar_color TEXT NOT NULL DEFAULT '#7C3AED',
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================
-- ROOMS TABLE
-- Public chat rooms (text + optional voice)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'general' NOT NULL,
  is_voice_enabled BOOLEAN DEFAULT true NOT NULL,
  member_count INT DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================
-- MESSAGES TABLE
-- Chat messages with foreign keys to rooms and users
-- ============================================================
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  type TEXT DEFAULT 'text' NOT NULL CHECK (type IN ('text', 'system')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Index for fast message queries per room
CREATE INDEX IF NOT EXISTS messages_room_id_idx ON public.messages (room_id, created_at DESC);

-- ============================================================
-- VOICE SESSIONS TABLE
-- Tracks who is currently in a voice room
-- ============================================================
CREATE TABLE IF NOT EXISTS public.voice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  livekit_identity TEXT,
  joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  left_at TIMESTAMPTZ
);

-- Index for active sessions per room
CREATE INDEX IF NOT EXISTS voice_sessions_room_active_idx
  ON public.voice_sessions (room_id)
  WHERE left_at IS NULL;

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- Enable RLS on all tables
-- ============================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voice_sessions ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- PROFILES POLICIES
-- ============================================================
-- Anyone authenticated (including anonymous) can view profiles
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT USING (auth.role() = 'authenticated');

-- Users can only insert/update their own profile
CREATE POLICY "profiles_insert" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- ============================================================
-- ROOMS POLICIES
-- ============================================================
-- Anyone authenticated can read rooms
CREATE POLICY "rooms_select" ON public.rooms
  FOR SELECT USING (auth.role() = 'authenticated');

-- ============================================================
-- MESSAGES POLICIES
-- ============================================================
-- Anyone authenticated can read messages
CREATE POLICY "messages_select" ON public.messages
  FOR SELECT USING (auth.role() = 'authenticated');

-- Anyone authenticated can insert messages
CREATE POLICY "messages_insert" ON public.messages
  FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND auth.uid() = user_id);

-- Users can delete their own messages
CREATE POLICY "messages_delete" ON public.messages
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- VOICE SESSIONS POLICIES
-- ============================================================
CREATE POLICY "voice_sessions_select" ON public.voice_sessions
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "voice_sessions_insert" ON public.voice_sessions
  FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND auth.uid() = user_id);

CREATE POLICY "voice_sessions_update" ON public.voice_sessions
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================================
-- REALTIME: Enable Realtime on messages table
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- ============================================================
-- SEED: Default chat rooms
-- (These are auto-created by the app too, but run this for faster first load)
-- ============================================================
INSERT INTO public.rooms (name, description, category, is_voice_enabled) VALUES
  ('# General',  'Anything goes — say hello!',                    'general', true),
  ('# Gaming',   'Talk games, share clips, find teammates',       'gaming',  true),
  ('# Music',    'Share tracks, discuss artists, vibe out',       'music',   true),
  ('# Tech',     'Code, gadgets, startups, AI — all of it',      'tech',    true),
  ('# Art',      'Sketches, digital art, design inspiration',    'art',     true),
  ('# Sports',   'Scores, teams, live reactions',                 'sports',  true),
  ('# Random',   'Pure chaos. You''ve been warned.',              'random',  true)
ON CONFLICT DO NOTHING;
