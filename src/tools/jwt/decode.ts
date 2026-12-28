export type Json = Record<string, unknown>
export interface Decoded {
  header: Json
  payload: Json
  /** Payload text as sent, so large numbers are not rounded. */
  headerText: string
  payloadText: string
  signatureBytes: number
  parts: [string, string, string]
}

export class JwtError extends Error {}

function segment(part: string, name: string): { value: Json; text: string } {
  if (!part) throw new JwtError(`The ${name} is empty.`)
  const bad = /[^A-Za-z0-9_-]/.exec(part)
  if (bad) {
    const hint = '+/='.includes(bad[0])
      ? ' JWTs use base64url, which writes + as -, / as _ and leaves out the = padding.'
      : ' Check that the whole token was copied and nothing was added.'
    throw new JwtError(`The ${name} contains "${bad[0]}", which is not allowed.${hint}`)
  }
  if (part.length % 4 === 1) throw new JwtError(`The ${name} is cut short. Some characters are missing.`)
  let text: string
  try {
    const bin = atob(part.replaceAll('-', '+').replaceAll('_', '/'))
    text = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
  } catch {
    throw new JwtError(`The ${name} does not decode to text. The token may be damaged or cut short.`)
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new JwtError(`The ${name} decodes, but is not valid JSON. The token may be damaged or cut short.`)
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new JwtError(`The ${name} must be a JSON object.`)
  return { value: value as Json, text }
}

/** Accepts a bare token, or one copied with its "Authorization: Bearer" prefix. */
export const clean = (input: string) =>
  input.trim().replace(/^authorization:\s*/i, '').replace(/^bearer\s+/i, '').replace(/^["']|["']$/g, '').replace(/\s+/g, '')

export function decode(input: string): Decoded {
  const parts = clean(input).split('.')
  if (parts.length === 5)
    throw new JwtError('This is an encrypted token (JWE). Its contents can only be read with the decryption key.')
  if (parts.length !== 3)
    throw new JwtError(`A JWT has 3 parts separated by dots. This has ${parts.length}${parts.length === 2 ? ', so the signature may be missing' : ''}.`)
  const h = segment(parts[0], 'header')
  const p = segment(parts[1], 'payload')
  if (/[^A-Za-z0-9_-]/.test(parts[2])) throw new JwtError('The signature contains characters that are not allowed in base64url.')
  return {
    header: h.value, payload: p.value, headerText: h.text, payloadText: p.text,
    signatureBytes: Math.floor((parts[2].length * 3) / 4), parts: parts as [string, string, string],
  }
}

export type Status = 'expired' | 'early' | 'current' | 'no-expiry' | 'unreadable'

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)

export function status(payload: Json, now: number): Status {
  if (payload.exp !== undefined && num(payload.exp) === undefined) return 'unreadable'
  const exp = num(payload.exp)
  const nbf = num(payload.nbf)
  if (exp !== undefined && now >= exp * 1000) return 'expired'
  if (nbf !== undefined && now < nbf * 1000) return 'early'
  return exp === undefined ? 'no-expiry' : 'current'
}

export function findings({ header, payload, signatureBytes }: Decoded, now: number): string[] {
  const out: string[] = []
  const alg = header.alg
  if (alg === undefined) out.push('The header has no alg, so a server cannot tell how the token was signed.')
  else if (typeof alg === 'string' && alg.toLowerCase() === 'none')
    out.push('alg is none, so this token is unsigned and anyone can change it. Servers must reject it.')
  else if (signatureBytes === 0) out.push('The signature is empty, although the header names a signing algorithm.')
  for (const k of ['exp', 'nbf', 'iat'] as const) {
    const v = payload[k]
    if (v === undefined) continue
    const n = num(v)
    if (n === undefined) out.push(`${k} must be a number of seconds, but it is ${JSON.stringify(v)}.`)
    else if (n > 1e11) out.push(`${k} looks like milliseconds. JWT times are in seconds, so servers will read a date thousands of years away.`)
  }
  const exp = num(payload.exp)
  const iat = num(payload.iat)
  if (exp !== undefined && iat !== undefined && exp <= iat) out.push('The token expires before it was issued.')
  if (iat !== undefined && iat < 1e11 && iat * 1000 > now + 60_000) out.push('iat is in the future. The clock on the server that issued the token may be wrong.')
  return out
}

export const CLAIMS: Record<string, string> = {
  iss: 'Issuer: who created the token',
  sub: 'Subject: who the token is about, usually a user ID',
  aud: 'Audience: the service meant to accept it',
  exp: 'Expires: rejected from this time on',
  nbf: 'Not before: rejected until this time',
  iat: 'Issued at',
  jti: 'Token ID: lets a server spot reuse or revoke it',
  azp: 'Authorized party: the client it was issued to',
  scope: 'Scopes: what the token allows',
  scp: 'Scopes: what the token allows',
  roles: 'Roles given to the subject',
  email: 'Email address',
  email_verified: 'Whether the email address was confirmed',
  name: 'Full name',
  auth_time: 'When the user last signed in',
  nonce: 'Ties the token to one sign-in request',
  sid: 'Session ID',
  client_id: 'The client it was issued to',
  tid: 'Tenant ID',
}
export const TIME_CLAIMS = new Set(['exp', 'nbf', 'iat', 'auth_time', 'updated_at'])

const b64url = (v: unknown) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(typeof v === 'string' ? v : JSON.stringify(v))))
    .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

/** A made-up token. Its signature is plain text, not a real one. */
export function sampleToken(now: number): string {
  const s = Math.floor(now / 1000)
  return [
    b64url({ alg: 'HS256', typ: 'JWT' }),
    b64url({ iss: 'https://auth.example.com', sub: 'user_4821', aud: 'orders-api', name: 'Zoë Park', scope: 'orders:read orders:write', iat: s - 600, exp: s + 3000 }),
    b64url('sample-signature-not-a-real-one!'),
  ].join('.')
}
