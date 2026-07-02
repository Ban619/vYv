-- ============================================================
-- vYv Schema Fix — Run this in Supabase SQL Editor
-- Fixes: messages→profiles join + auto-create profile trigger
-- ============================================================

-- 1. Add foreign key from messages.user_id → public.profiles(id)
--    This lets PostgREST do: messages?select=*,profile:profiles(*)
ALTER TABLE public.messages
  DROP CONSTRAINT IF EXISTS messages_user_id_fkey;

ALTER TABLE public.messages
  ADD CONSTRAINT messages_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 2. Create trigger to auto-create a profile row whenever a new user signs in
--    This runs on INSERT to auth.users (fires on anonymous sign-in too)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  adjectives TEXT[] := ARRAY[
    'Silent','Neon','Phantom','Cosmic','Shadow','Electric','Mystic',
    'Rogue','Stealth','Quantum','Arctic','Void','Solar','Dark','Ghost',
    'Storm','Prism','Echo','Surge','Flux','Apex','Nova','Cipher','Drift'
  ];
  nouns TEXT[] := ARRAY[
    'Fox','Wolf','Raven','Hawk','Viper','Phoenix','Dragon','Tiger',
    'Falcon','Lynx','Puma','Cobra','Mantis','Panther','Hydra','Orca',
    'Specter','Wraith','Shade','Sprite','Titan','Nomad','Ranger','Scout'
  ];
  colors TEXT[] := ARRAY[
    '#7C3AED','#2563EB','#059669','#DC2626','#D97706',
    '#06B6D4','#0891B2','#BE185D','#4F46E5','#16A34A','#EA580C','#9333EA'
  ];
  codename TEXT;
  avatar_color TEXT;
BEGIN
  -- Generate random codename like "SilentFox#4821"
  codename := adjectives[1 + floor(random() * array_length(adjectives, 1))::int]
           || nouns[1 + floor(random() * array_length(nouns, 1))::int]
           || '#'
           || lpad((1000 + floor(random() * 9000)::int)::text, 4, '0');

  avatar_color := colors[1 + floor(random() * array_length(colors, 1))::int];

  INSERT INTO public.profiles (id, codename, avatar_color)
  VALUES (NEW.id, codename, avatar_color)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Drop trigger if it exists, then recreate
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Backfill: create profiles for any anonymous users already signed in
--    who don't have a profile yet
INSERT INTO public.profiles (id, codename, avatar_color)
SELECT
  u.id,
  'Ghost' || floor(random() * 9000 + 1000)::text,
  '#7C3AED'
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;
