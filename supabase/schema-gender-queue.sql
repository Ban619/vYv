-- ============================================================
-- vYv Schema Update: Gender + Quick Match Queue
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. Add gender field to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS gender TEXT DEFAULT 'prefer_not_to_say'
  CHECK (gender IN ('male', 'female', 'other', 'prefer_not_to_say'));

-- 2. Create quick match queue table (1-on-1 pairing)
CREATE TABLE IF NOT EXISTS public.quick_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('chat', 'voice')),
  gender_pref TEXT DEFAULT 'any' CHECK (gender_pref IN ('male', 'female', 'other', 'any')),
  status TEXT DEFAULT 'waiting' CHECK (status IN ('waiting', 'matched', 'cancelled')),
  matched_with UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  matched_room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '2 minutes')
);

-- Index: find waiting users for matching
CREATE INDEX IF NOT EXISTS quick_queue_waiting_idx
  ON public.quick_queue (mode, status, gender_pref)
  WHERE status = 'waiting';

-- RLS
ALTER TABLE public.quick_queue ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can read/write their own queue entry
CREATE POLICY "queue_select" ON public.quick_queue
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "queue_insert" ON public.quick_queue
  FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND auth.uid() = user_id);

CREATE POLICY "queue_update" ON public.quick_queue
  FOR UPDATE USING (auth.uid() = user_id OR auth.role() = 'authenticated');

CREATE POLICY "queue_delete" ON public.quick_queue
  FOR DELETE USING (auth.uid() = user_id);

-- Enable Realtime on quick_queue so clients can listen for match events
ALTER PUBLICATION supabase_realtime ADD TABLE public.quick_queue;

-- 3. Create private 1-on-1 rooms table
CREATE TABLE IF NOT EXISTS public.private_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mode TEXT NOT NULL CHECK (mode IN ('chat', 'voice')),
  user_a UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  user_b UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- Messages in private rooms (reuse messages table with private_room_id)
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS private_room_id UUID REFERENCES public.private_rooms(id) ON DELETE CASCADE;

-- RLS on private_rooms
ALTER TABLE public.private_rooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "private_rooms_select" ON public.private_rooms
  FOR SELECT USING (auth.uid() = user_a OR auth.uid() = user_b);
CREATE POLICY "private_rooms_insert" ON public.private_rooms
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "private_rooms_update" ON public.private_rooms
  FOR UPDATE USING (auth.uid() = user_a OR auth.uid() = user_b);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.private_rooms;
