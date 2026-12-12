/**
 * Import an existing transcript (.vtt / .srt / .txt) — e.g. the .vtt Microsoft
 * Teams produces — so it can be read and summarised without running Whisper.
 *
 * Ported from the old "Perangkum Meeting Lokal" app and kept in step with
 * t-meet-desktop's `transcribemeet/importer.py`.
 */

import type { Segment, Transcript } from './models'

export const IMPORT_EXTENSIONS = ['.vtt', '.srt', '.txt']
export const IMPORT_BACKEND = 'import'
const PARAGRAPH_MAX_CHARS = 600

const TIME = String.raw`(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?`
const CUE_RE = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}`)
const VOICE_RE = /<v(?:\.[^\s>]*)?\s+([^>]+)>/
const TAG_RE = /<[^>]+>/g
const TXT_STAMP_RE = /^\[?\(?(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\)?\]?\s*[-–]?\s*/
const TXT_SPEAKER_RE = /^([^\s:][^:]{0,40}?):\s+(.+)$/
const SRT_SPEAKER_RE = /^\[([^\]]{1,40})\]$/

export function isImportable(name: string): boolean {
  const lower = name.toLowerCase()
  return IMPORT_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

function seconds(h?: string, m?: string, s?: string, ms?: string): number {
  let total = Number(h || 0) * 3600 + Number(m) * 60 + Number(s)
  if (ms) total += Number(ms.padEnd(3, '0').slice(0, 3)) / 1000
  return total
}

function stampToSeconds(stamp: string): number {
  const [main, frac] = stamp.replace(',', '.').split('.')
  const parts = main!.split(':').map(Number)
  while (parts.length < 3) parts.unshift(0)
  const [h, m, s] = parts as [number, number, number]
  return h * 3600 + m * 60 + s + (frac ? Number(`0.${frac}`) : 0)
}

function seg(start: number, end: number, text: string, speaker: string | null): Segment {
  return { start, end, text, words: [], speaker, no_speech_prob: null, avg_logprob: null }
}

function parseCues(content: string): Segment[] {
  const out: Segment[] = []
  const lines = content.replace(/\r\n?/g, '\n').split('\n')
  let i = 0
  while (i < lines.length) {
    const m = CUE_RE.exec(lines[i]!)
    if (!m) {
      i++
      continue
    }
    const start = seconds(m[1], m[2], m[3], m[4])
    const end = seconds(m[5], m[6], m[7], m[8])
    i++
    const texts: string[] = []
    let speaker: string | null = null
    while (i < lines.length && lines[i]!.trim()) {
      const line = lines[i]!.trim()
      i++
      const voice = VOICE_RE.exec(line)
      if (voice && speaker === null) speaker = voice[1]!.trim()
      if (speaker === null && !texts.length) {
        const srt = SRT_SPEAKER_RE.exec(line)
        if (srt) {
          speaker = srt[1]!.trim()
          continue
        }
      }
      const clean = line.replace(TAG_RE, '').trim()
      if (clean) texts.push(clean)
    }
    let text = texts.join(' ').trim()
    if (speaker === null) {
      const spk = TXT_SPEAKER_RE.exec(text)
      if (spk) {
        speaker = spk[1]!.trim()
        text = spk[2]!.trim()
      }
    }
    if (text) out.push(seg(start, Math.max(end, start), text, speaker))
  }
  return out
}

function parseTxt(content: string): Segment[] {
  const out: Segment[] = []
  for (const raw of content.replace(/\r\n?/g, '\n').split('\n')) {
    let line = raw.trim()
    if (!line) continue
    let start: number | null = null
    const stamp = TXT_STAMP_RE.exec(line)
    if (stamp) {
      start = stampToSeconds(stamp[1]!)
      line = line.slice(stamp[0].length).trim()
    }
    let speaker: string | null = null
    const spk = TXT_SPEAKER_RE.exec(line)
    if (spk) {
      speaker = spk[1]!.trim()
      line = spk[2]!.trim()
    }
    if (!line) continue
    if (start === null) start = out.length ? out[out.length - 1]!.start : 0
    out.push(seg(start, start, line, speaker))
  }
  for (let k = 0; k + 1 < out.length; k++) {
    out[k]!.end = Math.max(out[k]!.start, out[k + 1]!.start)
  }
  return out
}

function merge(segments: Segment[]): Segment[] {
  const out: Segment[] = []
  for (const s of segments) {
    const prev = out[out.length - 1]
    if (prev && prev.speaker === s.speaker && prev.text.length + s.text.length + 1 <= PARAGRAPH_MAX_CHARS) {
      prev.text = `${prev.text} ${s.text}`
      prev.end = Math.max(prev.end, s.end)
    } else {
      out.push({ ...s })
    }
  }
  return out
}

/** Turn the text of a .vtt/.srt/.txt file into a Transcript. */
export function parseTranscriptFile(name: string, content: string, language = 'id'): Transcript {
  const text = content.replace(/^﻿/, '')
  const lower = name.toLowerCase()
  const cueLike = text.split('\n').slice(0, 40).some((l) => CUE_RE.test(l))
  const raw = lower.endsWith('.vtt') || lower.endsWith('.srt') || cueLike ? parseCues(text) : parseTxt(text)
  if (!raw.length) throw new Error('Transkrip kosong atau formatnya tidak dikenali.')
  const segments = merge(raw)
  const speakers: string[] = []
  for (const s of segments) if (s.speaker && !speakers.includes(s.speaker)) speakers.push(s.speaker)
  return {
    segments,
    language,
    duration: Math.max(...segments.map((s) => s.end)),
    source: name,
    model: '-',
    backend: IMPORT_BACKEND,
    diarized: speakers.length > 0,
    speakers,
  }
}
