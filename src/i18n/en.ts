import type { Dict } from './id'

/** English copy. Must stay structurally identical to `id.ts` — `Dict` enforces it. */
export const en: Dict = {
  code: 'en',
  name: 'English',
  htmlLang: 'en',

  tagline: 'Fast in-browser transcription for short recordings',
  chipNoUpload: 'No upload',
  chipWebGPU: 'WebGPU on',
  chipWasm: 'CPU (WASM)',
  headerDesktopLink: 'Desktop App ↗',

  machineTitle: 'This machine',
  queueTitle: 'Queue',
  queueEmpty: 'Nothing queued yet.',
  addRecording: '+ Add recording',
  checking: 'Checking…',

  factBackend: 'Backend',
  factGPU: 'GPU',
  factCores: 'CPU cores',
  factRAM: 'RAM',
  factCache: 'Cache quota',
  factThreads: 'WASM threads',
  threadsOn: 'on',
  threadsOff: 'off',
  backendWasm: 'WASM (CPU)',

  noWebGPU:
    'This browser has no WebGPU, so transcription runs on CPU and is much slower. ' +
    'Use a recent Chrome/Edge or switch to T-Meet Desktop for native GPU speed.',

  speedTest: 'Benchmark',
  measuring: 'Measuring…',
  benchNeedsFile:
    'Add a recording first — the benchmark uses a two-minute slice of your own file.',
  benchReading: 'Reading audio…',
  benchColModel: 'Model',
  benchColSpeed: 'Speed',
  benchColThis: 'This recording',
  benchEstimateNote: '* estimated from the measured model, not measured directly.',

  heroPill: 'Instant & Zero-Install · Built for short recordings',
  dropTitle: 'Drop a meeting recording here',
  dropSub:
    'MP4, MOV, M4A, MP3 or WAV. Processed directly inside your browser — ' +
    'nothing is uploaded and no server ever touches your audio.',
  pickFile: 'Choose a file',
  dropJsonHint:
    'Got a .json from T-Meet Desktop, or a .vtt/.srt/.txt transcript (e.g. from Teams)? ' +
    'Drop it here too to read and summarise it without transcribing again.',

  pitch1Title: '100% on your device',
  pitch1Body:
    'Whisper weights download once into browser cache, then run locally and work offline.',
  pitch2Title: 'Word-level timestamps',
  pitch2Body:
    'Click any timestamp to jump to that moment in the recording. Export to MD, SRT, VTT, TXT, or JSON.',
  pitch3Title: 'Fast for short sessions',
  pitch3Body:
    'Great for voice notes, quick interviews, and short meetings with zero setup required.',

  companionTitle: 'Multi-hour meetings or need speaker labels?',
  companionBody:
    'Use T-Meet Desktop for long recordings, automatic speaker diarization, custom glossary terms, ' +
    'any container via FFmpeg (MKV/AVI), and native Apple MLX / CUDA GPU speed.',
  companionCta: 'Get T-Meet Desktop ↗',

  fieldModel: 'Model',
  fieldLanguage: 'Spoken language',
  languageHint: 'Locking the language beats auto-detection.',
  downloadNoteA: 'First download for this model: ',
  downloadNoteB: '. After that it lives in the browser cache and is never fetched again.',
  start: 'Start transcribing',
  startAll: (n: number) => `Start all (${n})`,

  stateQueued: 'waiting',
  stateDecoding: 'reading audio',
  stateLoading: 'downloading model',
  stateRunning: 'transcribing',
  stateDone: 'done',
  stateError: 'failed',
  stateCancelled: 'cancelled',

  cancel: 'Cancel',
  remove: 'Remove',
  retry: 'Try again',
  failed: 'Failed',
  cancelledTitle: 'Cancelled',

  readingAudio: 'Reading audio from the file…',
  preparingModel: 'Preparing the model…',
  downloadingA: 'Downloading model — ',
  downloadingOf: ' of ',
  modelReady: 'Model ready. Starting transcription…',
  stopping: 'Stopping…',
  cancelledBefore: 'Cancelled before it started.',
  cancelledClean: 'Cancelled. No half-finished transcript was kept.',
  finishedIn: (d: string) => `Finished in ${d}`,
  openedFromJson: 'Opened from a .json file',
  openedFromTranscript: 'Imported from a transcript file',

  progress: 'Progress',
  duration: 'Duration',
  speed: 'Speed',
  remaining: 'Remaining',
  partialTitle: 'Rough output so far — not yet grouped into paragraphs:',

  search: 'Search the transcript…',
  searchNone: 'no matches',
  searchHits: (n: number) => `${n} segments`,
  followPlayback: 'Follow playback',
  jumpTo: 'Jump to this point',
  words: 'Words',
  model: 'Model',
  language: 'Language',
  finishedInLabel: 'Finished in',
  speakers: 'Speakers',
  realtimeSuffix: 'realtime',
  noSpeech: 'No speech was detected.',

  errOOM:
    'Out of browser memory. Try a smaller model, close other tabs, or use T-Meet Desktop for long recordings.',
  errNetwork: (raw: string) =>
    `Could not download the model: ${raw}. Check your connection and try again — whatever already downloaded is kept.`,
  errUnsupported: (name: string) =>
    `This browser cannot read "${name}". Re-export it as MP4, M4A, MP3 or WAV — ` +
    'or use T-Meet Desktop, which uses FFmpeg and accepts any format.',
  errBadJson: (name: string, why: string) => `Could not open ${name}: ${why}`,
  errWorker: 'The worker stopped unexpectedly.',

  modelNotes: {
    base: 'The lightest option. Fast for quick memos or trying the workflow.',
    small: 'Balanced default. Ideal for short meetings.',
  },

  langNames: {
    '': 'Detect automatically',
    id: 'Indonesian',
    en: 'English',
    jv: 'Javanese',
    su: 'Sundanese',
    ms: 'Malay',
    zh: 'Chinese',
    ar: 'Arabic',
    ja: 'Japanese',
    ko: 'Korean',
  },

  footerA:
    'T-Meet Web — your files never leave this device; Whisper runs locally inside your browser.',
  footerB: 'For multi-hour recordings, speaker separation, and native speed, use ',
  footerLink: 'T-Meet Desktop',

  unitHour: 'h',
  unitMinute: 'min',
  unitSecond: 's',

  aiTitle: 'AI Insights & MoM',
  aiSub: 'Generate executive summary, key insights, decisions, and action items directly from your browser (Gemini / OpenAI BYOK or local LM Studio).',
  aiProvider: 'AI Provider',
  aiModel: 'Model',
  aiBaseUrl: 'Endpoint URL',
  aiApiKey: 'API Key',
  aiApiKeyPh: 'Enter API key…',
  aiGenerate: 'Generate Insights & MoM',
  aiRegenerate: 'Regenerate',
  aiGenerating: 'Analyzing transcript…',
  aiCopyMd: 'Copy Markdown',
  aiCopied: 'Copied!',
  aiDownload: 'Download .mom.md',
  aiDownloadDocx: 'Download .mom.docx',
  aiCopyPrompt: 'Copy Prompt',
  aiSaved: 'Saved in browser (IndexedDB)',
  aiProviders: {
    opencode: 'OpenCode Free (Free · No API Key)',
    hosted: 'T-Meet Cloud Free (Free · No API Key)',
    gemini: 'Gemini API (Own API Key / BYOK)',
    openai: 'OpenAI-Compatible (Own API Key / OpenRouter)',
    lmstudio: 'LM Studio (Local)',
  },
}
