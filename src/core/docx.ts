/**
 * Client-side .docx exporter for T-Meet Web using Template_MoM-Grid-Abu.docx.
 *
 * Preserves 100% of the Word template's layout, grey grid shading, borders,
 * fonts, and signature table by editing word/document.xml inside the ZIP
 * directly in the browser with `fflate` + DOMParser/XMLSerializer.
 */

import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { clock } from './formats'
import type { Transcript } from './models'

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const XML_NS = 'http://www.w3.org/XML/1998/namespace'
const DEFAULT_TEMPLATE_URL = '/templates/Template_MoM-Grid-Abu.docx'
export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

let cachedTemplate: Uint8Array | null = null

async function loadDefaultTemplate(): Promise<Uint8Array> {
  if (cachedTemplate) return cachedTemplate
  const res = await fetch(DEFAULT_TEMPLATE_URL)
  if (!res.ok) throw new Error(`Could not load .docx template (${res.status})`)
  cachedTemplate = new Uint8Array(await res.arrayBuffer())
  return cachedTemplate
}

function stripMd(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim()
}

function humanDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h) return `${h} jam ${m} menit`
  if (m) return `${m} menit ${s} detik`
  return `${s} detik`
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })
}

function meetingDateFromStem(stem: string): string {
  const m = stem.match(/(\d{4})-(\d{2})-(\d{2})(?:[ _](\d{2})-(\d{2}))?/)
  if (!m) return formatDate(new Date())
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const base = formatDate(d)
  return m[4] && m[5] ? `${base}, ${m[4]}:${m[5]}` : base
}

interface ParsedMoM {
  summary: string[]
  insights: string[]
  discussion: string[]
  decisions: string[]
  actions: string[]
  openQuestions: string[]
}

export function parseMoMSections(markdown: string): ParsedMoM {
  const sections: Record<string, string[]> = { summary: [] }
  let current = 'summary'

  for (const raw of (markdown || '').replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('#')) {
      const heading = stripMd(line.replace(/^#+\s*/, '')).toLowerCase()
      if (heading.includes('ringkasan') || heading.includes('executive') || heading.includes('summary')) {
        current = 'summary'
      } else if (heading.includes('insight')) {
        current = 'insights'
      } else if (heading.includes('pembahasan') || heading.includes('discussion') || heading.includes('agenda')) {
        current = 'discussion'
      } else if (heading.includes('keputusan') || heading.includes('decision')) {
        current = 'decisions'
      } else if (heading.includes('action') || heading.includes('tindak lanjut')) {
        current = 'actions'
      } else if (heading.includes('pertanyaan') || heading.includes('open question') || heading.includes('isu')) {
        current = 'openQuestions'
      } else if (heading.includes('minutes of meeting') || heading.includes('mom')) {
        continue
      } else {
        current = 'discussion'
      }
      sections[current] ??= []
      continue
    }
    ;(sections[current] ??= []).push(line)
  }

  const clean = (lines: string[] = []): string[] => {
    const out: string[] = []
    for (const ln of lines) {
      if (/^\|[\s:|-]+\|?$/.test(ln)) continue
      if (ln.startsWith('|')) {
        const cells = ln.replace(/^\|/, '').replace(/\|$/, '').split('|').map(stripMd)
        if (cells.some((c) => ['tugas', 'task', 'pic / pembicara', 'owner / speaker'].includes(c.toLowerCase()))) {
          continue
        }
        const row = cells.filter(Boolean).join(' — ')
        if (row) out.push(row)
        continue
      }
      const cleaned = stripMd(ln.replace(/^([-*•]|\d+[.)])\s+/, ''))
      if (cleaned) out.push(cleaned)
    }
    return out
  }

  return {
    summary: clean(sections.summary),
    insights: clean(sections.insights),
    discussion: clean(sections.discussion),
    decisions: clean(sections.decisions),
    actions: clean(sections.actions),
    openQuestions: clean(sections.openQuestions),
  }
}

function directChildren(parent: Element, localName: string): Element[] {
  return [...parent.childNodes].filter(
    (n): n is Element => n.nodeType === 1 && (n as Element).localName === localName,
  )
}

function setCellLines(doc: Document, tc: Element, lines: string[]): void {
  const existingPs = directChildren(tc, 'p')
  const protoP = existingPs[0]
  const protoPPr = protoP ? directChildren(protoP, 'pPr')[0] : undefined
  const protoR = protoP ? directChildren(protoP, 'r')[0] : undefined
  const protoRPr = protoR ? directChildren(protoR, 'rPr')[0] : undefined

  for (const p of existingPs) tc.removeChild(p)

  for (const text of lines.length ? lines : ['']) {
    const p = doc.createElementNS(W_NS, 'w:p')
    if (protoPPr) p.appendChild(protoPPr.cloneNode(true))
    const r = doc.createElementNS(W_NS, 'w:r')
    if (protoRPr) r.appendChild(protoRPr.cloneNode(true))
    const t = doc.createElementNS(W_NS, 'w:t')
    if (text.startsWith(' ') || text.endsWith(' ')) {
      t.setAttributeNS(XML_NS, 'xml:space', 'preserve')
    }
    t.textContent = text
    r.appendChild(t)
    p.appendChild(r)
    tc.appendChild(p)
  }
}

function setParagraphText(doc: Document, p: Element, text: string): void {
  const protoR = directChildren(p, 'r')[0]
  const protoRPr = protoR ? directChildren(protoR, 'rPr')[0] : undefined
  for (const child of [...p.childNodes]) {
    if (child.nodeType !== 1 || (child as Element).localName !== 'pPr') {
      p.removeChild(child)
    }
  }
  const r = doc.createElementNS(W_NS, 'w:r')
  if (protoRPr) r.appendChild(protoRPr.cloneNode(true))
  const t = doc.createElementNS(W_NS, 'w:t')
  t.textContent = text
  r.appendChild(t)
  p.appendChild(r)
}

function fillDiscussionTable(doc: Document, tbl: Element, rowsData: [string, string][]): void {
  const trs = directChildren(tbl, 'tr')
  if (trs.length < 3) return
  const protoTr = trs[2]!.cloneNode(true) as Element
  for (const tr of trs.slice(2)) tbl.removeChild(tr)

  const items = rowsData.length ? rowsData : ([['1', '-']] as [string, string][])
  for (const [col0, col1] of items) {
    const tr = protoTr.cloneNode(true) as Element
    const cells = directChildren(tr, 'tc')
    if (cells.length >= 2) {
      setCellLines(doc, cells[0]!, [col0])
      setCellLines(doc, cells[1]!, [col1])
    }
    tbl.appendChild(tr)
  }
}

async function buildFromTemplate(
  mutate: (doc: Document, body: Element) => void,
  customTemplate?: Uint8Array,
): Promise<Blob> {
  const bytes = customTemplate ?? (await loadDefaultTemplate())
  const files = unzipSync(bytes)
  const docEntry = files['word/document.xml']
  if (!docEntry) throw new Error('Invalid .docx template (missing word/document.xml)')

  const parser = new DOMParser()
  const doc = parser.parseFromString(strFromU8(docEntry), 'application/xml')
  const body = directChildren(doc.documentElement, 'body')[0]
  if (!body) throw new Error('Invalid .docx template (missing w:body)')

  mutate(doc, body)

  const xml = new XMLSerializer().serializeToString(doc)
  files['word/document.xml'] = strToU8(xml)
  const zipped = zipSync(files, { level: 6 })
  const outBytes = new Uint8Array(zipped.byteLength)
  outBytes.set(zipped)
  return new Blob([outBytes], { type: DOCX_MIME })
}

export function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export async function buildMoMDocx(
  transcript: Transcript,
  momMarkdown: string,
  stem: string,
  customTemplate?: Uint8Array,
): Promise<Blob> {
  const durationS = humanDuration(transcript.duration)
  const meetingDate = meetingDateFromStem(stem)
  const today = formatDate(new Date())
  const speakers = transcript.speakers || []
  const parsed = parseMoMSections(momMarkdown)

  return buildFromTemplate((doc, body) => {
    const tbls = directChildren(body, 'tbl')
    if (tbls.length < 6) return

    const t0 = directChildren(tbls[0]!, 'tr')
    if (t0.length >= 3) {
      setCellLines(doc, directChildren(t0[0]!, 'tc')[1]!, [`${meetingDate} (Durasi: ${durationS})`])
      setCellLines(doc, directChildren(t0[0]!, 'tc')[3]!, ['Online / Rekaman Rapat'])
      setCellLines(doc, directChildren(t0[1]!, 'tc')[1]!, ['T-Meet Web'])
      setCellLines(doc, directChildren(t0[1]!, 'tc')[3]!, ['-'])
      setCellLines(doc, directChildren(t0[2]!, 'tc')[1]!, [`Notulensi Rapat — ${stem}`])
      setCellLines(doc, directChildren(t0[2]!, 'tc')[3]!, [today])
    }

    const t1 = directChildren(tbls[1]!, 'tr')
    if (t1.length >= 2) {
      const att = speakers.length ? speakers.map((s) => `• ${s}`) : ['• (Pembicara tidak terdeteksi)']
      setCellLines(doc, directChildren(t1[1]!, 'tc')[0]!, att)
      setCellLines(doc, directChildren(t1[1]!, 'tc')[1]!, ['-'])
    }

    const t2 = directChildren(tbls[2]!, 'tr')
    if (t2.length >= 2) {
      const brief: string[] = parsed.summary.map((s) => `• ${s}`)
      if (parsed.insights.length) {
        brief.push('', 'Key Insights:', ...parsed.insights.map((s) => `• ${s}`))
      }
      setCellLines(doc, directChildren(t2[1]!, 'tc')[0]!, brief.length ? brief : ['-'])
    }

    const disc = parsed.discussion.length ? parsed.discussion : parsed.summary
    fillDiscussionTable(doc, tbls[3]!, disc.map((txt, i) => [String(i + 1), txt]))

    const t4 = directChildren(tbls[4]!, 'tr')
    if (t4.length >= 2) {
      const conc: string[] = []
      if (parsed.decisions.length) {
        conc.push('Keputusan Rapat:', ...parsed.decisions.map((s) => `• ${s}`))
      }
      if (parsed.actions.length) {
        if (conc.length) conc.push('')
        conc.push('Action Items (Tindak Lanjut):', ...parsed.actions.map((s, i) => `${i + 1}. ${s}`))
      }
      if (parsed.openQuestions.length) {
        if (conc.length) conc.push('')
        conc.push('Isu / Pertanyaan Terbuka:', ...parsed.openQuestions.map((s) => `• ${s}`))
      }
      setCellLines(doc, directChildren(t4[1]!, 'tc')[0]!, conc.length ? conc : ['-'])
    }

    const t5 = directChildren(tbls[5]!, 'tr')
    if (t5.length >= 2) {
      setCellLines(doc, directChildren(t5[1]!, 'tc')[0]!, [
        `1. Rekaman sumber: ${transcript.source} (${durationS})`,
        `2. Transkrip lengkap: ${stem}.docx / ${stem}.md / ${stem}.json`,
      ])
    }
  }, customTemplate)
}

export async function buildTranscriptDocx(
  transcript: Transcript,
  stem: string,
  customTemplate?: Uint8Array,
): Promise<Blob> {
  const durationS = humanDuration(transcript.duration)
  const meetingDate = meetingDateFromStem(stem)
  const today = formatDate(new Date())
  const speakers = transcript.speakers || []
  const segments = transcript.segments.filter((s) => s.text.trim())

  return buildFromTemplate((doc, body) => {
    const firstP = directChildren(body, 'p')[0]
    if (firstP) setParagraphText(doc, firstP, 'Meeting Transcript')

    const tbls = directChildren(body, 'tbl')
    if (tbls.length < 6) return

    const t0 = directChildren(tbls[0]!, 'tr')
    if (t0.length >= 3) {
      setCellLines(doc, directChildren(t0[0]!, 'tc')[1]!, [`${meetingDate} (Durasi: ${durationS})`])
      setCellLines(doc, directChildren(t0[0]!, 'tc')[3]!, [`Model: ${transcript.model} (${transcript.backend})`])
      setCellLines(doc, directChildren(t0[1]!, 'tc')[1]!, ['T-Meet Web'])
      setCellLines(doc, directChildren(t0[1]!, 'tc')[3]!, [`Bahasa: ${transcript.language}`])
      setCellLines(doc, directChildren(t0[2]!, 'tc')[1]!, [`Transkrip — ${stem}`])
      setCellLines(doc, directChildren(t0[2]!, 'tc')[3]!, [today])
    }

    const t1 = directChildren(tbls[1]!, 'tr')
    if (t1.length >= 2) {
      const att = speakers.length ? speakers.map((s) => `• ${s}`) : ['• (Tanpa pemisahan pembicara)']
      setCellLines(doc, directChildren(t1[1]!, 'tc')[0]!, att)
      setCellLines(doc, directChildren(t1[1]!, 'tc')[1]!, ['-'])
    }

    const t2 = directChildren(tbls[2]!, 'tr')
    if (t2.length >= 2) {
      setCellLines(doc, directChildren(t2[1]!, 'tc')[0]!, [
        `• Berkas sumber: ${transcript.source}`,
        `• Total durasi: ${durationS} · ${segments.length} segmen`,
      ])
    }

    const t3 = directChildren(tbls[3]!, 'tr')
    if (t3.length >= 2) {
      setCellLines(doc, directChildren(t3[0]!, 'tc')[0]!, ['Full Transcript'])
      const hdr = directChildren(t3[1]!, 'tc')
      if (hdr.length >= 2) {
        setCellLines(doc, hdr[0]!, ['Waktu'])
        setCellLines(doc, hdr[1]!, ['Transkrip'])
      }
    }

    fillDiscussionTable(
      doc,
      tbls[3]!,
      segments.map((seg) => [
        clock(seg.start),
        transcript.diarized && seg.speaker ? `[${seg.speaker}] ${seg.text.trim()}` : seg.text.trim(),
      ]),
    )

    const t4 = directChildren(tbls[4]!, 'tr')
    if (t4.length >= 2) {
      setCellLines(doc, directChildren(t4[1]!, 'tc')[0]!, [
        `Transkrip dibuat otomatis oleh T-Meet (${segments.length} segmen, durasi ${durationS}).`,
      ])
    }

    const t5 = directChildren(tbls[5]!, 'tr')
    if (t5.length >= 2) {
      setCellLines(doc, directChildren(t5[1]!, 'tc')[0]!, [`1. Rekaman sumber: ${transcript.source}`])
    }
  }, customTemplate)
}
