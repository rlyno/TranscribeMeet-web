/**
 * The transcript reader: paragraphs beside the recording, timestamps that
 * seek, the spoken segment highlighted as the media plays, and search that
 * both highlights and filters. Same behaviour as the desktop app's reader.
 */

import {
  AI_PROVIDERS,
  buildMoMPrompt,
  fetchOpenCodeFreeModels,
  formatTranscriptForAI,
  generateMoM,
  loadAIConfig,
  saveAIConfig,
  scanLMStudioModels,
  type AIProviderId,
} from '../core/ai'
import { buildMoMDocx, buildTranscriptDocx, triggerBlobDownload } from '../core/docx'
import { clock, MIME, RENDERERS, type Format } from '../core/formats'
import type { Transcript } from '../core/models'
import { transcriptText, wordCount } from '../core/models'
import { lang, t } from '../i18n'
import { download, el, escapeHTML } from './dom'
import { decimal } from './humanize'

const FORMATS: Format[] = ['md', 'srt', 'vtt', 'txt', 'json']
const SPEAKER_HUES = [225, 152, 28, 280, 345, 190, 50, 318, 120, 255]

function speakerHue(speaker?: string | null): number {
  const n = parseInt(String(speaker ?? '').replace(/\D/g, ''), 10) || 0
  return SPEAKER_HUES[n % SPEAKER_HUES.length]!
}

export interface ReaderOptions {
  transcript: Transcript
  /** Object URL of the original recording, when we still have it. */
  mediaUrl?: string
  mediaIsVideo?: boolean
  stem: string
  elapsedSeconds?: number
  mom?: string
  onMomChange?: (md: string) => void
}

export function renderReader(opts: ReaderOptions): HTMLElement {
  const { transcript } = opts
  const d = t()
  const wrap = el('div')

  let media: HTMLMediaElement | null = null
  if (opts.mediaUrl) {
    media = opts.mediaIsVideo
      ? el('video', { src: opts.mediaUrl, controls: true, preload: 'metadata' })
      : el('audio', { src: opts.mediaUrl, controls: true, preload: 'metadata' })
    wrap.append(el('div', { class: 'player-wrap' }, [media]))
  }

  const search = el('input', { type: 'search', placeholder: d.search, autocomplete: 'off' })
  const count = el('span', { class: 'count' })
  const follow = el('input', { type: 'checkbox', checked: true })

  const exports = el(
    'div',
    { class: 'exports' },
    [
      ...FORMATS.map((fmt) =>
        el('button', {
          class: 'quiet',
          onclick: () => download(`${opts.stem}.${fmt}`, RENDERERS[fmt](transcript), MIME[fmt]),
        }, [`.${fmt}`]),
      ),
      el('button', {
        class: 'quiet',
        onclick: async () => {
          const blob = await buildTranscriptDocx(transcript, opts.stem)
          triggerBlobDownload(`${opts.stem}.docx`, blob)
        },
      }, ['.docx']),
    ],
  )

  wrap.append(
    el('div', { class: 'toolbar' }, [
      search,
      count,
      media ? el('label', { class: 'follow' }, [follow, d.followPlayback]) : null,
      el('div', { class: 'spacer' }),
      exports,
    ]),
  )

  const speakerNote =
    transcript.diarized && transcript.speakers.length > 0
      ? el('span', {}, [`${d.speakers}: `, el('b', {}, [String(transcript.speakers.length)])])
      : null

  wrap.append(
    el('div', { class: 'summary' }, [
      el('span', {}, [`${d.duration}: `, el('b', {}, [clock(transcript.duration)])]),
      el('span', {}, [`${d.words}: `, el('b', {}, [String(wordCount(transcript))])]),
      el('span', {}, [`${d.model}: `, el('b', {}, [transcript.model])]),
      el('span', {}, [`${d.language}: `, el('b', {}, [transcript.language])]),
      opts.elapsedSeconds
        ? el('span', {}, [
            `${d.finishedInLabel}: `,
            el('b', {}, [clock(opts.elapsedSeconds)]),
            ` (${decimal(transcript.duration / Math.max(opts.elapsedSeconds, 0.001))}x ${d.realtimeSuffix})`,
          ])
        : null,
      speakerNote,
    ]),
  )

  wrap.append(renderAiSection(opts))

  const list = el('div', { class: 'transcript' })
  wrap.append(list)

  // One row per segment, built once; search and playback only toggle classes
  // and re-fill the paragraph HTML, never rebuild the list.
  const rows = transcript.segments.map((seg, i) => {
    const para = el('p')
    para.textContent = seg.text
    const showWho = transcript.diarized && seg.speaker && seg.speaker !== transcript.segments[i - 1]?.speaker
    const row = el('div', { class: 'seg' }, [
      el('button', {
        class: 'ts',
        title: d.jumpTo,
        onclick: () => {
          if (!media) return
          media.currentTime = seg.start
          void media.play()
        },
      }, [clock(seg.start)]),
      showWho
        ? el('span', { class: 'who', style: `--hue:${speakerHue(seg.speaker)}` }, [seg.speaker || 'SPEAKER'])
        : null,
      para,
    ])
    return { row, para, seg }
  })
  list.append(...rows.map((r) => r.row))

  const applySearch = () => {
    const q = search.value.trim()
    if (!q) {
      for (const { row, para, seg } of rows) {
        row.classList.remove('hidden')
        para.textContent = seg.text
      }
      count.textContent = ''
      return
    }
    const needle = q.toLowerCase()
    const re = new RegExp(escapeRegExp(q), 'gi')
    let hits = 0
    for (const { row, para, seg } of rows) {
      if (seg.text.toLowerCase().includes(needle)) {
        hits++
        para.innerHTML = escapeHTML(seg.text).replace(re, (m) => `<mark>${m}</mark>`)
        row.classList.remove('hidden')
      } else {
        para.textContent = seg.text
        row.classList.add('hidden')
      }
    }
    count.textContent = hits === 0 ? d.searchNone : d.searchHits(hits)
  }
  search.addEventListener('input', applySearch)

  if (media) {
    let currentIndex = -1
    media.addEventListener('timeupdate', () => {
      const now = media!.currentTime
      const found = rows.findIndex(({ seg }) => now >= seg.start && now < seg.end)
      if (found === currentIndex) return
      if (currentIndex >= 0) rows[currentIndex]?.row.classList.remove('current')
      currentIndex = found
      if (found < 0) return
      const row = rows[found]!.row
      row.classList.add('current')
      if (follow.checked) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }

  // A transcript with no timeline at all is still worth showing as plain text.
  if (rows.length === 0) {
    list.append(el('p', { class: 'empty' }, [transcriptText(transcript) || d.noSpeech]))
  }

  return wrap
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function appendInlineMd(parent: HTMLElement, text: string): void {
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parent.append(document.createTextNode(text.slice(last, m.index)))
    const tok = m[0]
    if (tok.startsWith('**')) parent.append(el('strong', {}, [tok.slice(2, -2)]))
    else parent.append(el('code', {}, [tok.slice(1, -1)]))
    last = re.lastIndex
  }
  if (last < text.length) parent.append(document.createTextNode(text.slice(last)))
}

function renderMarkdown(container: HTMLElement, md: string): void {
  container.textContent = ''
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  let ul: HTMLElement | null = null
  let i = 0
  while (i < lines.length) {
    const line = lines[i]!.trim()
    if (!line) { ul = null; i++; continue }
    if (line.startsWith('### ')) {
      ul = null
      const h = el('h4')
      appendInlineMd(h, line.slice(4))
      container.append(h)
      i++
      continue
    }
    if (line.startsWith('## ') || line.startsWith('# ')) {
      ul = null
      const h = el('h3')
      appendInlineMd(h, line.replace(/^#+\s+/, ''))
      container.append(h)
      i++
      continue
    }
    if (line.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|?$/.test(lines[i + 1]!.trim())) {
      ul = null
      const parseRow = (r: string) => r.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      const tbl = el('table', { class: 'md-table' })
      const thead = el('thead')
      const htr = el('tr')
      for (const cell of parseRow(line)) { const th = el('th'); appendInlineMd(th, cell); htr.append(th) }
      thead.append(htr)
      tbl.append(thead)
      const tbody = el('tbody')
      i += 2
      while (i < lines.length && lines[i]!.trim().startsWith('|')) {
        const tr = el('tr')
        for (const cell of parseRow(lines[i]!.trim())) { const td = el('td'); appendInlineMd(td, cell); tr.append(td) }
        tbody.append(tr)
        i++
      }
      tbl.append(tbody)
      container.append(tbl)
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      if (!ul) { ul = el('ul'); container.append(ul) }
      const li = el('li')
      appendInlineMd(li, line.replace(/^[-*]\s+/, ''))
      ul.append(li)
      i++
      continue
    }
    ul = null
    const p = el('p')
    appendInlineMd(p, line)
    container.append(p)
    i++
  }
}

function renderAiSection(opts: ReaderOptions): HTMLElement {
  const d = t()
  const cfg = loadAIConfig()
  let currentMd = opts.mom || ''

  const panel = el('section', { class: 'ai-panel' })
  const controls = el('div', { class: `ai-controls${currentMd ? ' hidden' : ''}` })

  const toggleBtn = el('button', {
    class: 'quiet',
    title: d.aiProvider,
    onclick: () => controls.classList.toggle('hidden'),
  }, ['⚙'])

  const head = el('div', { class: 'ai-head' }, [
    el('div', {}, [el('h3', {}, [d.aiTitle]), el('p', { class: 'hint' }, [d.aiSub])]),
    toggleBtn,
  ])

  const provSel = el(
    'select',
    {},
    (['opencode', 'hosted', 'gemini', 'openai', 'lmstudio'] as AIProviderId[]).map((k) => {
      const o = el('option', { value: k }, [d.aiProviders[k] ?? k])
      if (k === cfg.provider) o.selected = true
      return o
    }),
  )
  const modelListId = 'tmeetWebAiModels'
  const modelList = el('datalist', { id: modelListId })
  const modelIn = el('input', { type: 'text', value: cfg.model })
  modelIn.setAttribute('list', modelListId)
  const urlIn = el('input', { type: 'url', value: cfg.baseUrl })
  const keyIn = el('input', { type: 'password', value: cfg.apiKey, placeholder: d.aiApiKeyPh })

  const modelWrap = el('label', {}, [el('span', {}, [d.aiModel]), modelIn])
  const urlWrap = el('label', {}, [el('span', {}, [d.aiBaseUrl]), urlIn])
  const keyWrap = el('label', {}, [el('span', {}, [d.aiApiKey]), keyIn])

  const syncFields = () => {
    const spec = AI_PROVIDERS[provSel.value as AIProviderId]
    keyWrap.classList.toggle('hidden', spec.noKey)
    modelWrap.classList.toggle('hidden', !!spec.serverManaged)
    urlWrap.classList.toggle('hidden', !!spec.serverManaged || provSel.value === 'opencode' || provSel.value === 'gemini')
    if (provSel.value === 'opencode') {
      void fetchOpenCodeFreeModels().then((models) => {
        modelList.textContent = ''
        for (const m of models) modelList.append(el('option', { value: m }))
      })
    } else if (spec.local) {
      void scanLMStudioModels(urlIn.value)
        .then((ids) => {
          if (!ids?.length) return
          modelList.textContent = ''
          for (const m of ids) modelList.append(el('option', { value: m }))
          if (!ids.includes(modelIn.value)) {
            modelIn.value = ids[0]!
            persistCfg()
          }
        })
        .catch(() => {})
    }
  }
  const persistCfg = () =>
    saveAIConfig({
      provider: provSel.value as AIProviderId,
      baseUrl: urlIn.value.trim(),
      model: modelIn.value.trim(),
      apiKey: keyIn.value,
    })

  provSel.addEventListener('change', () => {
    const p = provSel.value as AIProviderId
    urlIn.value = AI_PROVIDERS[p].baseUrl
    modelIn.value = AI_PROVIDERS[p].defaultModel
    syncFields()
    persistCfg()
  })
  modelIn.addEventListener('change', persistCfg)
  urlIn.addEventListener('change', persistCfg)
  keyIn.addEventListener('change', persistCfg)

  controls.append(
    el('label', {}, [el('span', {}, [d.aiProvider]), provSel]),
    modelWrap,
    urlWrap,
    keyWrap,
    modelList,
  )
  syncFields()

  const statusLine = el('p', { class: `hint ai-status${currentMd ? '' : ' hidden'}` }, [
    currentMd ? d.aiSaved : '',
  ])
  const output = el('div', { class: `ai-output${currentMd ? '' : ' hidden'}` })
  if (currentMd) renderMarkdown(output, currentMd)

  const copyMdBtn = el('button', {
    class: `quiet${currentMd ? '' : ' hidden'}`,
    onclick: async () => {
      if (!currentMd) return
      await navigator.clipboard.writeText(currentMd)
      copyMdBtn.textContent = t().aiCopied
      setTimeout(() => { copyMdBtn.textContent = t().aiCopyMd }, 1600)
    },
  }, [d.aiCopyMd])

  const dlBtn = el('button', {
    class: `quiet${currentMd ? '' : ' hidden'}`,
    onclick: () => {
      if (!currentMd) return
      download(`${opts.stem}.mom.md`, `${currentMd}\n`, MIME.md)
    },
  }, [d.aiDownload])

  const dlDocxBtn = el('button', {
    class: `quiet${currentMd ? '' : ' hidden'}`,
    onclick: async () => {
      if (!currentMd) return
      const blob = await buildMoMDocx(opts.transcript, currentMd, opts.stem)
      triggerBlobDownload(`${opts.stem}.mom.docx`, blob)
    },
  }, [d.aiDownloadDocx])

  const promptBtn = el('button', {
    class: 'quiet',
    onclick: async () => {
      const { system, user } = buildMoMPrompt(formatTranscriptForAI(opts.transcript), lang())
      await navigator.clipboard.writeText(`${system}\n\n${user}`)
      promptBtn.textContent = t().aiCopied
      setTimeout(() => { promptBtn.textContent = t().aiCopyPrompt }, 1600)
    },
  }, [d.aiCopyPrompt])

  const genBtn = el('button', {
    onclick: async () => {
      const cur = t()
      persistCfg()
      genBtn.disabled = true
      genBtn.textContent = cur.aiGenerating
      statusLine.classList.add('hidden')
      statusLine.classList.remove('err')
      try {
        const md = await generateMoM(
          opts.transcript,
          {
            provider: provSel.value as AIProviderId,
            baseUrl: urlIn.value.trim(),
            model: modelIn.value.trim(),
            apiKey: keyIn.value,
          },
          lang(),
        )
        currentMd = md
        renderMarkdown(output, md)
        output.classList.remove('hidden')
        copyMdBtn.classList.remove('hidden')
        dlBtn.classList.remove('hidden')
        dlDocxBtn.classList.remove('hidden')
        statusLine.textContent = `${cur.aiSaved} · ${modelIn.value.trim()}`
        statusLine.classList.remove('hidden', 'err')
        genBtn.textContent = cur.aiRegenerate
        opts.onMomChange?.(md)
      } catch (err) {
        statusLine.textContent = err instanceof Error ? err.message : String(err)
        statusLine.classList.remove('hidden')
        statusLine.classList.add('err')
        genBtn.textContent = currentMd ? cur.aiRegenerate : cur.aiGenerate
      } finally {
        genBtn.disabled = false
      }
    },
  }, [currentMd ? d.aiRegenerate : d.aiGenerate])

  panel.append(head, controls, el('div', { class: 'ai-actions' }, [genBtn, copyMdBtn, dlBtn, dlDocxBtn, promptBtn]), statusLine, output)
  return panel
}
