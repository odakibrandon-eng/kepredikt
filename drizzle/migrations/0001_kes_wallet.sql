
ALTER TABLE public.profiles ADD COLUMN balance numeric(14,2) NOT NULL DEFAULT 0 CHECK (balance >= 0);
ALTER TABLE public.profiles ALTER COLUMN points SET DEFAULT 0;
COMMENT ON COLUMN public.profiles.points IS 'DEPRECATED: replaced by balance (KES)';

CREATE TABLE public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('deposit','withdrawal','stake','payout','refund')),
  amount numeric(14,2) NOT NULL,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('pending','completed','failed')),
  reference text,
  prediction_id uuid REFERENCES public.predictions(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wallet_tx_user_idx ON public.wallet_transactions(user_id, created_at DESC);
GRANT SELECT ON public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_transactions TO service_role;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own wallet transactions" ON public.wallet_transactions FOR SELECT TO authenticated USING (auth.uid() = user_id);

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
