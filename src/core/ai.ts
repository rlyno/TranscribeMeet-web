/**
 * AI Insights & Minutes of Meeting (MoM) client for T-Meet Web.
 *
 * Talks directly from the browser to either a local OpenAI-compatible server
 * (LM Studio) or a user-provided Cloud API (Gemini API, OpenAI,
 * OpenRouter) — zero server proxy required.
 */

import { clock } from './formats'
import type { Transcript } from './models'

export type AIProviderId = 'opencode' | 'hosted' | 'gemini' | 'openai' | 'lmstudio'

export interface AIConfig {
  provider: AIProviderId
  baseUrl: string
  model: string
  apiKey: string
}

export const AI_PROVIDERS: Record<
  AIProviderId,
  { baseUrl: string; defaultModel: string; noKey: boolean; local: boolean; serverManaged?: boolean; publicKey?: string }
> = {
  opencode: {
    baseUrl: 'https://opencode.ai/zen/v1',
    defaultModel: 'deepseek-v4.1-flash-free',
    noKey: true,
    local: false,
    publicKey: 'public',
  },
  hosted: {
    baseUrl: '/api/mom',
    defaultModel: 'auto',
    noKey: true,
    local: false,
    serverManaged: true,
  },
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    noKey: false,
    local: false,
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    noKey: false,
    local: false,
  },
  lmstudio: {
    baseUrl: 'http://localhost:1234/v1',
    defaultModel: 'local-model',
    noKey: true,
    local: true,
  },
}

const OPENCODE_FALLBACK_MODELS = [
  'deepseek-v4.1-flash-free',
  'big-pickle',
  'mimo-v2.6-flash-free',
  'seaglass-alpha-free',
]

export async function fetchOpenCodeFreeModels(): Promise<string[]> {
  try {
    const res = await fetch('https://opencode.ai/zen/v1/models', {
      headers: { Authorization: 'Bearer public' },
    })
    if (!res.ok) return OPENCODE_FALLBACK_MODELS
    const data = (await res.json()) as {
      data?: {
        id?: string
        type?: string
        cost?: { text?: { input?: { price?: number }; output?: { price?: number } } }
      }[]
    }
    const free = (data.data ?? [])
      .filter(
        (m) =>
          m.id &&
          m.type === 'chat' &&
          m.cost?.text?.input?.price === 0 &&
          m.cost?.text?.output?.price === 0,
      )
      .map((m) => m.id!)
    return free.length ? free : OPENCODE_FALLBACK_MODELS
  } catch {
    return OPENCODE_FALLBACK_MODELS
  }
}

const CFG_KEY = 'tmeet.web.ai'

export function loadAIConfig(): AIConfig {
  const fallback: AIConfig = {
    provider: 'opencode',
    baseUrl: AI_PROVIDERS.opencode.baseUrl,
    model: AI_PROVIDERS.opencode.defaultModel,
    apiKey: '',
  }
  try {
    const raw = localStorage.getItem(CFG_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<Omit<AIConfig, 'provider'>> & { provider?: string }
    if (parsed.provider === 'ollama') {
      // Ollama is no longer offered; its local replacement is LM Studio (own URL and model).
      return { ...fallback, provider: 'lmstudio', baseUrl: AI_PROVIDERS.lmstudio.baseUrl, model: AI_PROVIDERS.lmstudio.defaultModel }
    }
    const provider: AIProviderId =
      parsed.provider && parsed.provider in AI_PROVIDERS ? (parsed.provider as AIProviderId) : 'opencode'
    return {
      provider,
      baseUrl: parsed.baseUrl || AI_PROVIDERS[provider].baseUrl,
      model: parsed.model || AI_PROVIDERS[provider].defaultModel,
      apiKey: parsed.apiKey || '',
    }
  } catch {
    return fallback
  }
}

export function saveAIConfig(cfg: AIConfig): void {
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg))
  } catch {
    // Private browsing or blocked storage.
  }
}

export function formatTranscriptForAI(transcript: Transcript): string {
  const lines: string[] = []
  for (const seg of transcript.segments) {
    const text = seg.text.trim()
    if (!text) continue
    const ts = clock(seg.start)
    lines.push(transcript.diarized && seg.speaker ? `[${ts}] ${seg.speaker}: ${text}` : `[${ts}] ${text}`)
  }
  return lines.join('\n')
}

export function buildMoMPrompt(transcriptText: string, lang: 'id' | 'en'): { system: string; user: string } {
  if (lang === 'en') {
    return {
      system:
        'You are an expert executive meeting analyst. Produce concise, accurate AI Insights and a structured Minutes of Meeting (MoM) strictly grounded in the transcript. Never invent facts, names, or deadlines not present in the transcript. Use clean Markdown.',
      user:
        'Analyze the following meeting transcript and produce:\n\n' +
        '## Executive Summary\n' +
        '- 3–5 bullet points capturing the core purpose and outcomes.\n\n' +
        '## Key Insights\n' +
        '- Main themes, notable takeaways, risks, or unresolved tensions.\n\n' +
        '## Minutes of Meeting (MoM)\n' +
        '### Discussion Points\n' +
        '- Grouped by topic with brief context (cite timestamps like [00:12:30] when helpful).\n\n' +
        '### Decisions\n' +
        '- Concrete agreements or conclusions reached.\n\n' +
        '### Action Items\n' +
        '| Task | Owner / Speaker | Target / Notes |\n' +
        '|---|---|---|\n' +
        '(List every actionable follow-up; write `TBD` if owner or deadline was not stated.)\n\n' +
        '### Open Questions\n' +
        '- Items needing follow-up in the next meeting.\n\n' +
        `---\nTRANSCRIPT:\n${transcriptText}`,
    }
  }

  return {
    system:
      'Anda adalah analis rapat eksekutif yang teliti. Buat Ringkasan & Insight AI serta Minutes of Meeting (MoM) terstruktur yang 100% berdasar pada isi transkrip. Jangan mengarang fakta, nama, atau tenggat yang tidak ada di transkrip. Gunakan Markdown yang rapi dalam Bahasa Indonesia.',
    user:
      'Analisis transkrip rapat berikut dan buat dokumen terstruktur:\n\n' +
      '## Ringkasan Eksekutif\n' +
      '- 3–5 poin ringkas yang merangkum tujuan dan hasil utama rapat.\n\n' +
      '## Key Insights\n' +
      '- Tema utama, temuan penting, risiko, atau hambatan yang muncul.\n\n' +
      '## Minutes of Meeting (MoM)\n' +
      '### Pokok Pembahasan\n' +
      '- Dikelompokkan per topik dengan konteks singkat (sertakan timestamp seperti [00:12:30] bila relevan).\n\n' +
      '### Keputusan Rapat\n' +
      '- Kesepakatan atau keputusan konkret yang diambil.\n\n' +
      '### Action Items (Tindak Lanjut)\n' +
      '| Tugas | PIC / Pembicara | Target / Catatan |\n' +
      '|---|---|---|\n' +
      '(Daftarkan semua tindak lanjut; tulis `Belum ditentukan` jika PIC atau tenggat tidak disebut.)\n\n' +
      '### Pertanyaan / Isu Terbuka\n' +
      '- Hal yang masih perlu ditindaklanjuti pada rapat berikutnya.\n\n' +
      `---\nTRANSKRIP:\n${transcriptText}`,
  }
}

function splitChunks(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text]
  const chunks: string[] = []
  let current: string[] = []
  let size = 0
  for (const line of text.split('\n')) {
    const add = line.length + 1
    if (current.length && size + add > maxChars) {
      chunks.push(current.join('\n'))
      current = [line]
      size = add
    } else {
      current.push(line)
      size += add
    }
  }
  if (current.length) chunks.push(current.join('\n'))
  return chunks
}

async function chatCompletion(
  cfg: AIConfig,
  system: string,
  user: string,
): Promise<string> {
  const spec = AI_PROVIDERS[cfg.provider]
  if (spec.serverManaged) {
    const res = await fetch('/api/mom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ system, user }),
    })
    const data = (await res.json().catch(() => ({}))) as { markdown?: string; error?: string }
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
    if (!data.markdown) throw new Error('Server returned an empty response.')
    return data.markdown
  }

  const url = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const key = cfg.apiKey.trim() || spec.publicKey || ''
  if (key) headers.Authorization = `Bearer ${key}`

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: cfg.model.trim(),
      temperature: 0.2,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  })
  if (!res.ok) {
    const body = (await res.text().catch(() => '')).slice(0, 300)
    throw new Error(`HTTP ${res.status}: ${body || res.statusText}`)
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string | { text?: string }[] } }[]
  }
  const content = data.choices?.[0]?.message?.content
  if (Array.isArray(content)) {
    return content.map((p) => p.text || '').join('').trim()
  }
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('AI endpoint returned an empty response.')
  }
  return content.trim()
}

/**
 * Chat models LM Studio offers, loaded ones first. A browser cannot read the
 * model folder on disk, so unfinished downloads are not detected here.
 * Returns null when the server does not answer.
 */
export async function scanLMStudioModels(baseUrl: string): Promise<string[] | null> {
  const root = baseUrl.replace(/\/+$/, '')
  try {
    const res = await fetch(`${root.replace(/\/v1$/, '')}/api/v0/models`)
    if (res.ok) {
      const data = (await res.json()) as { data?: { id?: string; type?: string; state?: string; publisher?: string }[] }
      const rows = (data.data ?? []).filter(
        (m) => m.id && (m.type === 'llm' || m.type === 'vlm') && m.publisher !== 'model-extension-pack',
      )
      return [...rows.filter((m) => m.state === 'loaded'), ...rows.filter((m) => m.state !== 'loaded')].map((m) => m.id!)
    }
  } catch {
    // Not LM Studio's REST API; try the OpenAI-compatible list.
  }
  try {
    const res = await fetch(`${root}/models`)
    if (!res.ok) return null
    const data = (await res.json()) as { data?: { id?: string }[] }
    return (data.data ?? []).map((m) => m.id).filter((id): id is string => Boolean(id && !id.toLowerCase().includes('embed')))
  } catch {
    return null
  }
}

/**
 * The chat model LM Studio has loaded (else its first chat model), or null.
 * LM Studio's REST API (/api/v0/models) says each model's type and state; /v1/models is the fallback.
 */
export async function resolveLoadedModel(baseUrl: string): Promise<string | null> {
  const root = baseUrl.replace(/\/+$/, '')
  try {
    const res = await fetch(`${root.replace(/\/v1$/, '')}/api/v0/models`)
    if (res.ok) {
      const data = (await res.json()) as { data?: { id?: string; type?: string; state?: string; publisher?: string }[] }
      const rows = (data.data ?? []).filter(
        // Extension packs ship small internal models (e.g. speech); not for chat.
        (m) => m.id && (m.type === 'llm' || m.type === 'vlm') && m.publisher !== 'model-extension-pack',
      )
      const hit = rows.find((m) => m.state === 'loaded') ?? rows[0]
      if (hit?.id) return hit.id
    }
  } catch {
    // Not LM Studio's REST API; try the OpenAI-compatible list.
  }
  try {
    const res = await fetch(`${root}/models`)
    if (!res.ok) return null
    const data = (await res.json()) as { data?: { id?: string }[] }
    const hit = (data.data ?? []).find((m) => m.id && !m.id.toLowerCase().includes('embed'))
    return hit?.id ?? null
  } catch {
    return null
  }
}

export async function generateMoM(
  transcript: Transcript,
  cfg: AIConfig,
  lang: 'id' | 'en',
): Promise<string> {
  const spec = AI_PROVIDERS[cfg.provider]
  if (cfg.provider === 'lmstudio' && ['', 'local-model'].includes(cfg.model.trim())) {
    // Use whatever model is loaded in LM Studio (as the old meeting-notes app did).
    const loaded = await resolveLoadedModel(cfg.baseUrl || spec.baseUrl)
    if (loaded) cfg = { ...cfg, model: loaded }
  }
  if (!spec.noKey && !cfg.apiKey.trim()) {
    throw new Error(lang === 'id' ? 'API key wajib diisi untuk provider cloud.' : 'API key is required for cloud providers.')
  }
  const formatted = formatTranscriptForAI(transcript)
  if (!formatted) {
    throw new Error(lang === 'id' ? 'Transkrip kosong.' : 'Transcript is empty.')
  }

  const chunks = splitChunks(formatted, spec.local ? 22000 : 95000)
  if (chunks.length === 1) {
    const { system, user } = buildMoMPrompt(chunks[0]!, lang)
    return chatCompletion(cfg, system, user)
  }

  const notes: string[] = []
  for (let i = 0; i < chunks.length; i++) {
    const sys =
      lang === 'en'
        ? 'Extract concise, factual discussion points, insights, decisions, action items, and open questions from this part of a meeting transcript.'
        : 'Ekstrak pokok pembahasan, insight, keputusan, action items, dan isu terbuka secara ringkas dan faktual dari bagian transkrip ini.'
    const usr = `Part ${i + 1}/${chunks.length}:\n\n${chunks[i]}`
    const part = await chatCompletion(cfg, sys, usr)
    notes.push(`### Part ${i + 1}/${chunks.length}\n${part}`)
  }
  const { system, user } = buildMoMPrompt(notes.join('\n\n'), lang)
  return chatCompletion(cfg, system, user)
}
