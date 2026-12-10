# Kepredikt roadmap

- [x] Core app: markets, YES/NO odds, Google/Apple sign-in, dashboard, profile with photo
- [x] Balances in real KES (starting balance 0, min stake KES 10)
- [ ] M-Pesa deposits (STK push) — blocked: owner has no Paybill/Till + Daraja API access yet
- [ ] M-Pesa withdrawals (B2C) — blocked: needs Daraja B2C credentials
- [x] History page: Active (pending) section separate from Wins & Losses, with date + time
- [x] Live odds: market changes show for every user at once
- [x] Auto-rotate: expired markets disappear and a queued market takes their place immediately
- [x] Market resolution + payouts to winners (owner tells Lovable the result in chat; no admin page)
- [x] Admin account odakibrandon@gmail.com: admin page with all wins/losses, users, markets, settle results, add markets
- [x] Short markets ending in 1 week, 2 weeks, 3 weeks, 1 month (+ filter by time left)
- [x] Hide other users' KES balances from the public (privacy)
- [ ] Keep the queue stocked: 19 markets waiting now; admin adds more from the Admin page
- [ ] Legal: 18+ age check, responsible-gambling limits (owner is BCLB licensed)

## Solana USDC implementation
- [x] Add manual KES/USDC and automatic funded-currency prediction selection; keep history amounts separate
- [x] Preserve existing KES data; add isolated integer USDC accounting and immutable balanced journal
- [x] Wallet Standard connection and signed, expiring ownership challenges
- [x] Official mint balance reads and independently verified finalized deposits
- [x] Atomic withdrawal reservation, admin authorization and secure signer integration
- [x] USDC prediction stakes, collateralized payouts and settlement
- [x] Wallet page and mobile controls
- [ ] Devnet end-to-end payments — blocked: treasury address, funded Devnet test wallet and secure withdrawal signer needed
- [x] Abuse rate limiting — implement approved interim transactional database limits
