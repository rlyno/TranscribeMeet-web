/**
 * Vercel Serverless Function: POST /api/mom
 *
 * Powers T-Meet Web's "T-Meet Cloud Free" option so hosted users can generate
 * AI Insights & MoM with 1 click — zero login, zero API key required.
 *
 * Configure in Vercel Project Settings -> Environment Variables:
 *   GEMINI_API_KEY   (recommended — free tier at aistudio.google.com)
 *   AI_API_KEY       (optional alternative if using Groq / OpenRouter / OpenAI)
 *   AI_BASE_URL      (optional, defaults to Gemini OpenAI-compatible endpoint)
 *   AI_MODEL         (optional, defaults to gemini-2.5-flash)
 */

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai'
const DEFAULT_MODEL = 'gemini-2.5-flash'
const MAX_CHARS = 120_000
const RATE_LIMIT = 10
const RATE_WINDOW_MS = 60 * 60 * 1000

const hits = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const cur = hits.get(ip)
  if (!cur || now > cur.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return true
  }
  if (cur.count >= RATE_LIMIT) return false
  cur.count += 1
  return true
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

export async function POST(request: Request): Promise<Response> {
  const env = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
  const apiKey = (env.GEMINI_API_KEY || env.AI_API_KEY || '').trim()
  if (!apiKey) {
    return json(
      {
        error:
          'T-Meet Cloud Free is not configured on this server yet (missing GEMINI_API_KEY). Use OpenCode Free or enter your own API key.',
      },
      503,
    )
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  if (!checkRateLimit(ip)) {
    return json(
      {
        error:
          'Hourly free limit reached for this IP. Try again later, switch to OpenCode Free, or use your own API key.',
      },
      429,
    )
  }

  let body: { system?: string; user?: string }
  try {
    body = (await request.json()) as { system?: string; user?: string }
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const system = String(body.system || '').trim()
  const user = String(body.user || '').trim()
  if (!user) return json({ error: 'Missing prompt content.' }, 400)
  if (user.length > MAX_CHARS) {
    return json({ error: `Transcript exceeds free cloud limit (${MAX_CHARS} chars).` }, 413)
  }

  const baseUrl = (env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')
  const model = (env.AI_MODEL || DEFAULT_MODEL).trim()

  const upstream = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        ...(system ? [{ role: 'system', content: system }] : []),
        { role: 'user', content: user },
      ],
    }),
  })

  if (!upstream.ok) {
    const detail = (await upstream.text().catch(() => '')).slice(0, 300)
    return json({ error: `Upstream AI error (${upstream.status}): ${detail || upstream.statusText}` }, 502)
  }

  const data = (await upstream.json()) as {
    choices?: { message?: { content?: string | { text?: string }[] } }[]
  }
  const raw = data.choices?.[0]?.message?.content
  const markdown = Array.isArray(raw) ? raw.map((p) => p.text || '').join('').trim() : String(raw || '').trim()
  if (!markdown) return json({ error: 'AI returned an empty response.' }, 502)

  return json({ markdown, model })
}
