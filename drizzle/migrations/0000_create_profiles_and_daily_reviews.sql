CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  theme text NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
  reminder_enabled boolean NOT NULL DEFAULT true,
  reminder_time time NOT NULL DEFAULT '21:00',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()));

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

CREATE FUNCTION public.profiles_before_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.id := OLD.id;
  NEW.created_at := OLD.created_at;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_before_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_before_update();

CREATE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.daily_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  review_date date NOT NULL,
  completed_rules jsonb NOT NULL,
  completion_percentage smallint NOT NULL DEFAULT 0 CHECK (completion_percentage BETWEEN 0 AND 100),
  reflection_well text NOT NULL DEFAULT '',
  reflection_improvement text NOT NULL DEFAULT '',
  reflection_gratitude text NOT NULL DEFAULT '',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT daily_reviews_one_per_day UNIQUE (user_id, review_date),
  CONSTRAINT daily_reviews_reflection_length CHECK (
    char_length(reflection_well) <= 4000
    AND char_length(reflection_improvement) <= 4000
    AND char_length(reflection_gratitude) <= 4000
  )
);

CREATE INDEX daily_reviews_user_date_desc_idx
  ON public.daily_reviews (user_id, review_date DESC);

GRANT SELECT, INSERT, UPDATE ON public.daily_reviews TO authenticated;
GRANT ALL ON public.daily_reviews TO service_role;

ALTER TABLE public.daily_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own reviews"
  ON public.daily_reviews FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can add their own reviews"
  ON public.daily_reviews FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can edit their own reviews"
  ON public.daily_reviews FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE FUNCTION public.daily_reviews_before_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  rule_keys text[] := ARRAY[
    'no_pornography', 'no_masturbation', 'no_social_scrolling',
    'daily_exercise', 'walk_30_min', 'drink_water', 'eat_healthy',
    'daily_prayers', 'read_quran', 'read_20_min'
  ];
  k text;
  done_count int := 0;
BEGIN
  IF jsonb_typeof(NEW.completed_rules) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'completed_rules must be an object of the 10 rules';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(NEW.completed_rules)) <> 10 THEN
    RAISE EXCEPTION 'completed_rules must contain exactly the 10 rules';
  END IF;
  FOREACH k IN ARRAY rule_keys LOOP
    IF jsonb_typeof(NEW.completed_rules -> k) IS DISTINCT FROM 'boolean' THEN
      RAISE EXCEPTION 'completed_rules is missing a true/false value for rule %', k;
    END IF;
    IF (NEW.completed_rules ->> k)::boolean THEN
      done_count := done_count + 1;
    END IF;
  END LOOP;

  NEW.completion_percentage := done_count * 10;
  NEW.updated_at := now();

  IF TG_OP = 'UPDATE' THEN
    NEW.user_id := OLD.user_id;
    NEW.review_date := OLD.review_date;
    NEW.submitted_at := OLD.submitted_at;
  ELSE
    NEW.submitted_at := now();
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER daily_reviews_before_write
  BEFORE INSERT OR UPDATE ON public.daily_reviews
  FOR EACH ROW EXECUTE FUNCTION public.daily_reviews_before_write();