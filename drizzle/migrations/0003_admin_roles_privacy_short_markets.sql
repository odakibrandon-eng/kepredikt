
-- ROLES
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin')
$$;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE lower(email) = 'odakibrandon@gmail.com'
ON CONFLICT DO NOTHING;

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
  IF lower(NEW.email) = 'odakibrandon@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;

-- PRIVACY: balances are private
REVOKE SELECT ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, full_name, username, avatar_url, bio, location, created_at, updated_at) ON public.profiles TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS TABLE (id uuid, full_name text, username text, avatar_url text, bio text, location text, balance numeric, created_at timestamptz, is_admin boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.full_name, p.username, p.avatar_url, p.bio, p.location, p.balance, p.created_at, public.has_role(p.id, 'admin')
  FROM public.profiles p WHERE p.id = auth.uid()
$$;
REVOKE ALL ON FUNCTION public.get_my_profile() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;

-- LIVE LINE-UP SIZE
CREATE OR REPLACE FUNCTION public.active_market_ids(_limit integer DEFAULT 26)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.markets
  WHERE status = 'open' AND closes_at > now()
  ORDER BY display_order, created_at
  LIMIT _limit
$$;

-- ADMIN: overview
CREATE OR REPLACE FUNCTION public.admin_overview()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN jsonb_build_object(
    'users', (SELECT count(*) FROM public.profiles),
    'total_balance', (SELECT coalesce(sum(balance),0) FROM public.profiles),
    'open_count', (SELECT count(*) FROM public.predictions WHERE status = 'open'),
    'open_stake', (SELECT coalesce(sum(stake),0) FROM public.predictions WHERE status = 'open'),
    'open_liability', (SELECT coalesce(sum(potential_payout),0) FROM public.predictions WHERE status = 'open'),
    'won_count', (SELECT count(*) FROM public.predictions WHERE status = 'won'),
    'won_paid', (SELECT coalesce(sum(potential_payout),0) FROM public.predictions WHERE status = 'won'),
    'lost_count', (SELECT count(*) FROM public.predictions WHERE status = 'lost'),
    'lost_stake', (SELECT coalesce(sum(stake),0) FROM public.predictions WHERE status = 'lost'),
    'settled_stake', (SELECT coalesce(sum(stake),0) FROM public.predictions WHERE status <> 'open'),
    'awaiting_markets', (SELECT count(*) FROM public.markets WHERE status = 'open' AND closes_at <= now())
  );
END; $$;
REVOKE ALL ON FUNCTION public.admin_overview() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_overview() TO authenticated;

-- ADMIN: all predictions
CREATE OR REPLACE FUNCTION public.admin_list_predictions(_status text DEFAULT NULL, _limit integer DEFAULT 300)
RETURNS TABLE (id uuid, user_id uuid, user_name text, user_email text, market_id uuid, question text, side boolean, stake numeric, odds numeric, potential_payout numeric, status text, created_at timestamptz, settled_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
  SELECT pr.id, pr.user_id, p.full_name, u.email::text, pr.market_id, m.question, pr.side, pr.stake, pr.odds, pr.potential_payout, pr.status, pr.created_at, pr.settled_at
  FROM public.predictions pr
  JOIN public.profiles p ON p.id = pr.user_id
  LEFT JOIN auth.users u ON u.id = pr.user_id
  JOIN public.markets m ON m.id = pr.market_id
  WHERE _status IS NULL OR pr.status = _status
  ORDER BY coalesce(pr.settled_at, pr.created_at) DESC
  LIMIT least(greatest(_limit, 1), 1000);
END; $$;
REVOKE ALL ON FUNCTION public.admin_list_predictions(text, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_predictions(text, integer) TO authenticated;

-- ADMIN: users
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (id uuid, email text, full_name text, username text, avatar_url text, balance numeric, created_at timestamptz, is_admin boolean, open_count bigint, won_count bigint, lost_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
  SELECT p.id, u.email::text, p.full_name, p.username, p.avatar_url, p.balance, p.created_at, public.has_role(p.id, 'admin'),
    count(pr.*) FILTER (WHERE pr.status = 'open'),
    count(pr.*) FILTER (WHERE pr.status = 'won'),
    count(pr.*) FILTER (WHERE pr.status = 'lost')
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  LEFT JOIN public.predictions pr ON pr.user_id = p.id
  GROUP BY p.id, u.email
  ORDER BY p.created_at DESC;
END; $$;
REVOKE ALL ON FUNCTION public.admin_list_users() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;

-- ADMIN: settle
CREATE OR REPLACE FUNCTION public.admin_resolve_market(_market_id uuid, _outcome boolean)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN public.resolve_market(_market_id, _outcome);
END; $$;
REVOKE ALL ON FUNCTION public.admin_resolve_market(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_resolve_market(uuid, boolean) TO authenticated;

-- ADMIN: create market
CREATE OR REPLACE FUNCTION public.admin_create_market(
  _question text, _description text, _category text, _closes_at timestamptz, _yes_chance numeric, _publish_now boolean
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _id uuid;
  _order integer;
  _liq numeric := 10000;
  _p numeric;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF _question IS NULL OR char_length(trim(_question)) < 10 OR char_length(_question) > 200 THEN RAISE EXCEPTION 'Question must be 10–200 characters'; END IF;
  IF char_length(coalesce(_description, '')) > 1000 THEN RAISE EXCEPTION 'Rules text is too long'; END IF;
  IF _category NOT IN ('politics','companies','finance','banks','tech') THEN RAISE EXCEPTION 'Unknown category'; END IF;
  IF _closes_at <= now() + interval '1 hour' THEN RAISE EXCEPTION 'Closing time must be at least 1 hour from now'; END IF;
  _p := least(greatest(coalesce(_yes_chance, 0.5), 0.05), 0.95);
  IF _publish_now THEN
    SELECT coalesce(min(display_order), 1) - 1 INTO _order FROM public.markets WHERE status = 'open' AND closes_at > now();
  ELSE
    SELECT coalesce(max(display_order), 100) + 1 INTO _order FROM public.markets;
  END IF;
  INSERT INTO public.markets (question, description, category, closes_at, yes_pool, no_pool, display_order)
  VALUES (trim(_question), coalesce(trim(_description), ''), _category, _closes_at, round(_liq * _p, 2), round(_liq * (1 - _p), 2), _order)
  RETURNING id INTO _id;
  INSERT INTO public.market_snapshots (market_id, yes_prob) VALUES (_id, round(_p, 4));
  RETURN _id;
END; $$;
REVOKE ALL ON FUNCTION public.admin_create_market(text, text, text, timestamptz, numeric, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_market(text, text, text, timestamptz, numeric, boolean) TO authenticated;
