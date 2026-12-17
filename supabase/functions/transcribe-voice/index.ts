/**
 * Turns a short recording into text for the player to check. Nothing is stored. It exists because
 * the browser's own speech recognition is missing or blocked in several browsers, such as Brave.
 */
const MODEL = 'whisper-large-v3-turbo'
/** Well above a minute of speech, the longest the app records. */
const MAX_BYTES = 2_000_000
const TYPES: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'mp4', 'audio/ogg': 'ogg' }

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST',
}

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'content-type': 'application/json' },
  })

interface Segment {
  text: string
  no_speech_prob: number
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (request.method !== 'POST') return reply(405, { error: 'method' })
  const aiKey = Deno.env.get('GROQ_API_KEY')
  if (!aiKey) return reply(503, { error: 'unavailable' })
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return reply(413, { error: 'size' })

  const form = await request.formData().catch(() => null)
  const audio = form?.get('audio')
  if (!(audio instanceof File) || !audio.size || audio.size > MAX_BYTES) return reply(400, { error: 'audio' })
  const type = audio.type.split(';')[0]
  if (!TYPES[type]) return reply(400, { error: 'audio' })

  // Runs as the player, so the database is what decides whether the session is valid.
  const claim = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/claim_voice_request`, {
    method: 'POST',
    headers: {
      apikey: request.headers.get('apikey') ?? '',
      authorization: request.headers.get('authorization') ?? '',
      'content-type': 'application/json',
    },
    body: '{}',
  })
  if (claim.status === 401 || claim.status === 403) return reply(401, { error: 'signed-out' })
  if (!claim.ok) return reply(502, { error: 'unavailable' })
  if (!(await claim.json())) return reply(429, { error: 'voice-limit' })

  // No language is set: the player may not speak the one the app is in.
  const body = new FormData()
  body.set('file', new File([audio], `voice.${TYPES[type]}`, { type }))
  body.set('model', MODEL)
  body.set('temperature', '0')
  body.set('response_format', 'verbose_json')
  try {
    const answer = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { authorization: `Bearer ${aiKey}` },
      signal: AbortSignal.timeout(25_000),
      body,
    })
    if (answer.status === 429) return reply(429, { error: 'busy' })
    if (!answer.ok) {
      console.error('Transcription failed', answer.status)
      return reply(502, { error: 'unavailable' })
    }
    const { segments } = (await answer.json()) as { segments?: Segment[] }
    // The model makes sentences up for silence, so those parts are dropped.
    const spoken = (segments ?? []).filter((s) => s.no_speech_prob < 0.6)
    return reply(200, { text: spoken.map((s) => s.text.trim()).join(' ') })
  } catch (error) {
    console.error('Transcription failed', error instanceof Error ? error.name : 'unknown')
    return reply(502, { error: 'unavailable' })
  }
})
