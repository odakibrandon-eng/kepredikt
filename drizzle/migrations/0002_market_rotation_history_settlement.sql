
ALTER TABLE public.markets ADD COLUMN display_order integer NOT NULL DEFAULT 1000;
UPDATE public.markets m SET display_order = r.rn
FROM (SELECT id, row_number() OVER (ORDER BY featured DESC, volume DESC) AS rn FROM public.markets) r
WHERE m.id = r.id;
CREATE INDEX markets_active_idx ON public.markets(status, display_order, closes_at);

ALTER TABLE public.predictions ADD COLUMN settled_at timestamptz;

-- The live line-up: the first N open, unexpired markets in queue order.
CREATE OR REPLACE FUNCTION public.active_market_ids(_limit integer DEFAULT 16)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.markets
  WHERE status = 'open' AND closes_at > now()
  ORDER BY display_order, created_at
  LIMIT _limit
$$;
GRANT EXECUTE ON FUNCTION public.active_market_ids(integer) TO anon, authenticated;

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
  IF _stake IS NULL OR _stake < 10 THEN RAISE EXCEPTION 'Minimum stake is KES 10'; END IF;
  IF _stake > 100000 THEN RAISE EXCEPTION 'Maximum stake is KES 100,000'; END IF;

  SELECT * INTO _m FROM public.markets WHERE id = _market_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Market not found'; END IF;
  IF _m.status <> 'open' OR _m.closes_at <= now() THEN RAISE EXCEPTION 'This market is closed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.active_market_ids() a WHERE a = _market_id) THEN
    RAISE EXCEPTION 'This market is not open yet';
  END IF;

  SELECT balance INTO _bal FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF _bal IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF _bal < _stake THEN RAISE EXCEPTION 'Not enough balance. Deposit KES to continue'; END IF;

  IF _side THEN _p := _m.yes_pool / (_m.yes_pool + _m.no_pool);
  ELSE _p := _m.no_pool / (_m.yes_pool + _m.no_pool); END IF;
  _p := least(greatest(_p, 0.02), 0.98);
  _odds := round(1 / _p, 2);

  SELECT NOT EXISTS (SELECT 1 FROM public.predictions WHERE user_id = _uid AND market_id = _market_id) INTO _first;

  UPDATE public.profiles SET balance = balance - _stake WHERE id = _uid;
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

  INSERT INTO public.wallet_transactions (user_id, kind, amount, prediction_id, reference)
  VALUES (_uid, 'stake', -_stake, _row.id, CASE WHEN _side THEN 'YES' ELSE 'NO' END);
  RETURN _row;
END; $$;
REVOKE ALL ON FUNCTION public.place_prediction(uuid, boolean, numeric) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.place_prediction(uuid, boolean, numeric) TO authenticated;

-- Settle a market: pay winners their locked payout, mark the rest lost. System-only.
CREATE OR REPLACE FUNCTION public.resolve_market(_market_id uuid, _outcome boolean)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _m public.markets;
  _r record;
  _n integer := 0;
BEGIN
  SELECT * INTO _m FROM public.markets WHERE id = _market_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Market not found'; END IF;
  IF _m.status = 'resolved' THEN RAISE EXCEPTION 'Market already resolved'; END IF;

  UPDATE public.markets SET status = 'resolved', outcome = _outcome,
    closes_at = least(closes_at, now())
  WHERE id = _market_id;

  FOR _r IN SELECT * FROM public.predictions WHERE market_id = _market_id AND status = 'open' FOR UPDATE LOOP
    IF _r.side = _outcome THEN
      UPDATE public.predictions SET status = 'won', settled_at = now() WHERE id = _r.id;
      UPDATE public.profiles SET balance = balance + _r.potential_payout WHERE id = _r.user_id;
      INSERT INTO public.wallet_transactions (user_id, kind, amount, prediction_id, reference)
      VALUES (_r.user_id, 'payout', _r.potential_payout, _r.id, CASE WHEN _outcome THEN 'YES won' ELSE 'NO won' END);
    ELSE
      UPDATE public.predictions SET status = 'lost', settled_at = now() WHERE id = _r.id;
    END IF;
    _n := _n + 1;
  END LOOP;
  RETURN _n;
END; $$;
REVOKE ALL ON FUNCTION public.resolve_market(uuid, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_market(uuid, boolean) TO service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.markets;
