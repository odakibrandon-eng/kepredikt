import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

export const Route = createFileRoute('/api/public/solana/monitor')({
  server: { handlers: { POST: async ({ request }) => {
    const authFailure = await authenticateCronRequest(request);
    if (authFailure) return authFailure;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const s = await import('@/lib/solana/backend.server');
    const { data, error } = await supabaseAdmin.from('solana_operations').select('*').eq('status', 'confirming').order('created_at').limit(25);
    if (error) return Response.json({ error: 'monitor_unavailable' }, { status: 500 });
    let checked = 0;
    for (const op of data ?? []) {
      try {
        const n = op.network as 'devnet' | 'mainnet-beta';
        await s.reconcile(op, await s.rpc(n, process.env[n === 'devnet' ? 'SOLANA_DEVNET_RPC_URL' : 'SOLANA_MAINNET_RPC_URL']));
        checked++;
      } catch (e) { console.error('solana monitor', op.id, e instanceof Error ? e.message : 'unknown'); }
    }
    return Response.json({ checked });
  } } },
});
