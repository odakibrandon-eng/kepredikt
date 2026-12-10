<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

<!-- AGENT-MEMORY:BEGIN -->
- Odds math lives in `src/lib/odds.ts` and is mirrored in the `public.place_prediction` SQL function; change both together (the DB function is the source of truth for money).
- Balances only change inside SECURITY DEFINER SQL functions; `profiles.balance` is not client-updatable (column-level UPDATE grants). Keep it that way for deposits/payouts.
- Every money movement writes a `wallet_transactions` row so the wallet history stays complete.
- Public market reads go through `src/lib/markets.functions.ts` (publishable server client) so pages render on the server; signed-in data uses the browser client under `_authenticated/`.
- Avatars bucket is private (workspace blocks public buckets); store a long-lived signed URL in `profiles.avatar_url`.
- Single auth listener in `src/lib/auth.tsx` (AuthProvider); don't add per-page `onAuthStateChange` subscribers.
- Live line-up = first N open, unexpired markets by `display_order` (`public.active_market_ids`, mirrored by `LIVE_MARKET_COUNT` in `markets.functions.ts`); add new markets with a higher `display_order` so they queue. Derived on read, no cron, so expiry swaps are instant.
- Settle results only with `public.resolve_market(id, outcome)` (service_role) or its admin wrapper `admin_resolve_market`; it pays winners and writes wallet rows.
- Admin = `user_roles` row checked by `public.is_admin()`; every admin read/write is a SECURITY DEFINER `admin_*` function that checks it. `profiles.balance` is not publicly selectable; own balance comes from `get_my_profile()`.
- `LiveMarkets` (root) is the single realtime subscription on `markets`; it also refreshes the list when the soonest market expires.
- USDC is separate from KES: authoritative money is integer base units in `usdc_entries`; every journal balances to zero and is immutable. Never derive USDC from legacy numeric `amount`/`stake` columns.
- USDC credits only after backend finalized-chain verification; record the signed transaction signature before broadcast and let monitoring decide ambiguous outcomes.
- Mainnet money requires DB `authorization_complete`, the per-feature DB flag and server secret `SOLANA_MAINNET_FINANCIAL_ENABLED=true`.
- Keep Solana browser-entry aliases aligned in `vite.config.ts` and `nitro.config.ts`: Vite and the final Nitro server bundler resolve dependencies separately, and Workers cannot resolve node-only exports.
- Prediction currency selection uses separate per-currency stakes and available platform balances; Auto prefers a valid KES stake, then enabled USDC, without conversion or combining funds.
<!-- AGENT-MEMORY:END -->
