
-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  username text UNIQUE,
  avatar_url text,
  bio text,
  location text,
  points numeric(14,2) NOT NULL DEFAULT 1000,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT username_format CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,20}$'),
  CONSTRAINT full_name_len CHECK (full_name IS NULL OR char_length(full_name) <= 80),
  CONSTRAINT bio_len CHECK (bio IS NULL OR char_length(bio) <= 280),
  CONSTRAINT location_len CHECK (location IS NULL OR char_length(location) <= 60)
);
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT UPDATE (full_name, username, avatar_url, bio, location, updated_at) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    left(coalesce(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'), 80),
    coalesce(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- MARKETS
CREATE TABLE public.markets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL CHECK (category IN ('politics','companies','finance','banks','tech')),
  closes_at timestamptz NOT NULL,
  yes_pool numeric(14,2) NOT NULL DEFAULT 5000 CHECK (yes_pool > 0),
  no_pool numeric(14,2) NOT NULL DEFAULT 5000 CHECK (no_pool > 0),
  volume numeric(14,2) NOT NULL DEFAULT 0,
  traders integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  outcome boolean,
  featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.markets TO anon, authenticated;
GRANT ALL ON public.markets TO service_role;
ALTER TABLE public.markets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Markets are public" ON public.markets FOR SELECT TO anon, authenticated USING (true);

-- PRICE HISTORY
CREATE TABLE public.market_snapshots (
  id bigserial PRIMARY KEY,
  market_id uuid NOT NULL REFERENCES public.markets(id) ON DELETE CASCADE,
  yes_prob numeric(6,4) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX market_snapshots_market_idx ON public.market_snapshots(market_id, created_at);
GRANT SELECT ON public.market_snapshots TO anon, authenticated;
GRANT ALL ON public.market_snapshots TO service_role;
ALTER TABLE public.market_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Snapshots are public" ON public.market_snapshots FOR SELECT TO anon, authenticated USING (true);

-- PREDICTIONS
CREATE TABLE public.predictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  market_id uuid NOT NULL REFERENCES public.markets(id) ON DELETE CASCADE,
  side boolean NOT NULL,
  stake numeric(14,2) NOT NULL CHECK (stake > 0),
  odds numeric(8,2) NOT NULL,
  potential_payout numeric(14,2) NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','won','lost')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX predictions_user_idx ON public.predictions(user_id, created_at DESC);
GRANT SELECT ON public.predictions TO authenticated;
GRANT ALL ON public.predictions TO service_role;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own predictions" ON public.predictions FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- PLACE PREDICTION (atomic)
CREATE OR REPLACE FUNCTION public.place_prediction(_market_id uuid, _side boolean, _stake numeric)
RETURNS public.predictions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _m public.markets;
  _bal numeric;
  _p numeric;
  _odds numeric;
  _row public.predictions;
  _first boolean;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Please sign in to predict'; END IF;
  IF _stake IS NULL OR _stake < 10 THEN RAISE EXCEPTION 'Minimum stake is 10 points'; END IF;
  IF _stake > 100000 THEN RAISE EXCEPTION 'Stake too large'; END IF;

  SELECT * INTO _m FROM public.markets WHERE id = _market_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Market not found'; END IF;
  IF _m.status <> 'open' OR _m.closes_at <= now() THEN RAISE EXCEPTION 'This market is closed'; END IF;

  SELECT points INTO _bal FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF _bal IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF _bal < _stake THEN RAISE EXCEPTION 'Not enough points'; END IF;

  IF _side THEN _p := _m.yes_pool / (_m.yes_pool + _m.no_pool);
  ELSE _p := _m.no_pool / (_m.yes_pool + _m.no_pool); END IF;
  _p := least(greatest(_p, 0.02), 0.98);
  _odds := round(1 / _p, 2);

  SELECT NOT EXISTS (SELECT 1 FROM public.predictions WHERE user_id = _uid AND market_id = _market_id) INTO _first;

  UPDATE public.profiles SET points = points - _stake WHERE id = _uid;
  UPDATE public.markets SET
    yes_pool = yes_pool + CASE WHEN _side THEN _stake ELSE 0 END,
    no_pool  = no_pool  + CASE WHEN _side THEN 0 ELSE _stake END,
    volume = volume + _stake,
    traders = traders + CASE WHEN _first THEN 1 ELSE 0 END
  WHERE id = _market_id
  RETURNING * INTO _m;

  INSERT INTO public.market_snapshots (market_id, yes_prob)
  VALUES (_market_id, round(_m.yes_pool / (_m.yes_pool + _m.no_pool), 4));

  INSERT INTO public.predictions (user_id, market_id, side, stake, odds, potential_payout)
  VALUES (_uid, _market_id, _side, _stake, _odds, round(_stake * _odds, 2))
  RETURNING * INTO _row;
  RETURN _row;
END; $$;
REVOKE ALL ON FUNCTION public.place_prediction(uuid, boolean, numeric) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.place_prediction(uuid, boolean, numeric) TO authenticated;

-- STORAGE: avatars (private bucket, per-user folder)
CREATE POLICY "Avatar read for signed in" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars');
CREATE POLICY "Avatar upload own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Avatar update own folder" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Avatar delete own folder" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- SEED MARKETS (yes_pool/no_pool reflect starting chance of YES)
INSERT INTO public.markets (question, description, category, closes_at, yes_pool, no_pool, volume, traders, featured) VALUES
('Will William Ruto be re-elected President in the August 2027 general election?', 'Resolves YES if the IEBC declares William Ruto winner of the 2027 presidential election (including after any Supreme Court petition).', 'politics', '2027-08-09 18:00:00+03', 4800, 5200, 184200, 2311, true),
('Will the united opposition field a single presidential candidate by 30 June 2027?', 'Resolves YES if the main opposition parties formally back one joint presidential candidate before 30 June 2027.', 'politics', '2027-06-30 23:59:00+03', 4200, 5800, 96400, 1204, false),
('Will the IEBC declare the 2027 presidential results within 7 days of voting?', 'Resolves YES if official presidential results are announced within 7 days after election day.', 'politics', '2027-08-16 23:59:00+03', 7000, 3000, 41300, 588, false),
('Will the Finance Bill 2027 be signed into law before 1 July 2027?', 'Resolves YES if the President assents to the Finance Bill 2027 before 1 July 2027.', 'politics', '2027-06-30 23:59:00+03', 7500, 2500, 52800, 701, false),
('Will Safaricom report FY2027 net profit above KES 80 billion?', 'Based on Safaricom PLC''s audited results for the year ending 31 March 2027.', 'companies', '2027-05-20 18:00:00+03', 4500, 5500, 73100, 912, true),
('Will M-Pesa reach 40 million monthly active customers in Kenya by end of 2027?', 'Resolves YES if Safaricom reports 40M+ one-month active M-Pesa customers in Kenya in any release before 31 Dec 2027.', 'companies', '2027-12-31 23:59:00+03', 4000, 6000, 28900, 377, false),
('Will Kenya Airways report a full-year profit for 2026?', 'Resolves YES if KQ''s audited FY2026 results show a profit after tax.', 'companies', '2027-04-30 18:00:00+03', 4500, 5500, 35600, 464, false),
('Will the shilling trade weaker than KES 135 per US dollar on 31 March 2027?', 'Uses the CBK indicative mean USD/KES rate published for 31 March 2027.', 'finance', '2027-03-31 18:00:00+03', 3000, 7000, 61700, 845, true),
('Will the CBK cut the Central Bank Rate at its next MPC meeting?', 'Resolves YES if the Monetary Policy Committee lowers the CBR at its next scheduled meeting.', 'finance', '2027-02-15 18:00:00+03', 5500, 4500, 47200, 633, false),
('Will Kenya''s inflation be below 5% in the March 2027 KNBS report?', 'Uses the year-on-year CPI inflation figure published by KNBS for March 2027.', 'finance', '2027-03-31 18:00:00+03', 5500, 4500, 22800, 301, false),
('Will the NSE All Share Index (NASI) end 2026 higher than it started?', 'Compares the NASI close on the last trading day of 2026 against its first close of 2026.', 'finance', '2026-12-31 18:00:00+03', 7000, 3000, 39500, 520, false),
('Will Equity Group post a higher FY2026 net profit than KCB Group?', 'Compares audited FY2026 profit after tax of Equity Group Holdings and KCB Group.', 'banks', '2027-04-15 18:00:00+03', 5000, 5000, 44100, 598, true),
('Will KCB Group declare a total dividend of KES 3 or more per share for FY2026?', 'Resolves YES if KCB''s total declared FY2026 dividend per share is at least KES 3.00.', 'banks', '2027-04-30 18:00:00+03', 5000, 5000, 18700, 249, false),
('Will a Kenyan bank announce a merger or acquisition deal before 30 June 2027?', 'Any CBK-licensed commercial bank publicly announcing a merger or acquisition counts.', 'banks', '2027-06-30 23:59:00+03', 5500, 4500, 15400, 212, false),
('Will a Kenyan tech startup announce a US$50M+ funding round before July 2027?', 'Resolves YES if a Kenya-headquartered startup announces a single equity round of US$50M or more.', 'tech', '2027-06-30 23:59:00+03', 4500, 5500, 26300, 355, true),
('Will Safaricom 5G be live in all 47 counties by end of 2027?', 'Resolves YES if Safaricom confirms 5G coverage in every county by 31 Dec 2027.', 'tech', '2027-12-31 23:59:00+03', 3500, 6500, 19200, 263, false);

-- SEED 30 days of history per market, drifting toward today's chance
INSERT INTO public.market_snapshots (market_id, yes_prob, created_at)
SELECT m.id,
  least(0.97, greatest(0.03,
    (m.yes_pool / (m.yes_pool + m.no_pool))
    + (sin(d * 0.7 + length(m.question)) * 0.06 + (random() - 0.5) * 0.03) * (d / 30.0)
  ))::numeric(6,4),
  now() - (d || ' days')::interval
FROM public.markets m
CROSS JOIN generate_series(30, 1, -1) AS d;

INSERT INTO public.market_snapshots (market_id, yes_prob)
SELECT id, round(yes_pool / (yes_pool + no_pool), 4) FROM public.markets;
