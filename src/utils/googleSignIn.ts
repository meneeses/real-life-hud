export interface GoogleReply {
  token: string
  state: string | null
}

export async function sha256(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** `nonce` comes back inside the signed token, which proves it was issued for this request. */
export const googleSignInUrl = (clientId: string, redirect: string, state: string, nonce: string) =>
  `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: 'id_token',
    scope: 'openid email profile',
    prompt: 'select_account',
    state,
    nonce,
  })}`

/** Reads what Google left after the `#` when it sent the player back. */
export function takeGoogleReply(hash: string): GoogleReply | 'cancelled' | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const token = params.get('id_token')
  if (token) return { token, state: params.get('state') }
  return params.has('error') ? 'cancelled' : null
}
