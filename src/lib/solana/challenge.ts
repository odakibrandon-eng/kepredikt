export function challengeMessage(input: { domain: string; address: string; network: string; nonce: string; expiresAt: string }) {
  return `${input.domain} wants you to verify your Solana wallet for Kepredikt.\n\nAddress: ${input.address}\nNetwork: ${input.network}\nNonce: ${input.nonce}\nExpires: ${input.expiresAt}\n\nThis signature does not authorize a transfer.`;
}
