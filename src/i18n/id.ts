/** Indonesian copy. The shape of this object is the contract; see `en.ts`. */
export const id = {
  code: 'id',
  name: 'Bahasa Indonesia',
  htmlLang: 'id',

  tagline: 'Transkrip cepat di browser untuk rekaman singkat',
  chipNoUpload: 'Tanpa unggah',
  chipWebGPU: 'WebGPU aktif',
  chipWasm: 'CPU (WASM)',
  headerDesktopLink: 'Versi Desktop ↗',

  machineTitle: 'Mesin ini',
  queueTitle: 'Antrian',
  queueEmpty: 'Belum ada rekaman.',
  addRecording: '+ Tambah rekaman',
  checking: 'Memeriksa…',

  factBackend: 'Backend',
  factGPU: 'GPU',
  factCores: 'Core CPU',
  factRAM: 'RAM',
  factCache: 'Kuota cache',
  factThreads: 'Thread WASM',
  threadsOn: 'aktif',
  threadsOff: 'nonaktif',
  backendWasm: 'WASM (CPU)',

  noWebGPU:
    'Browser ini tidak menyediakan WebGPU, jadi transkripsi jalan di CPU dan jauh lebih lambat. ' +
    'Gunakan Chrome/Edge terbaru atau pakai T-Meet Desktop untuk kecepatan native.',

  speedTest: 'Uji kecepatan',
  measuring: 'Mengukur…',
  benchNeedsFile:
    'Tambahkan satu rekaman dulu — uji kecepatan memakai potongan 2 menit dari rekaman Anda sendiri.',
  benchReading: 'Membaca audio…',
  benchColModel: 'Model',
  benchColSpeed: 'Kecepatan',
  benchColThis: 'Rekaman ini',
  benchEstimateNote: '* diperkirakan dari model yang diukur, bukan hasil pengukuran langsung.',

  heroPill: 'Instan & Tanpa Install · Ideal untuk rekaman singkat',
  dropTitle: 'Taruh rekaman meeting di sini',
  dropSub:
    'MP4, MOV, M4A, MP3, atau WAV. Berkas dibaca dan ditranskrip langsung di browser Anda — ' +
    'tidak ada unggahan, tidak ada server yang menyentuh audio Anda.',
  pickFile: 'Pilih berkas rekaman',
  dropJsonHint:
    'Punya berkas .json dari T-Meet Desktop, atau transkrip .vtt/.srt/.txt (mis. dari Teams)? ' +
    'Taruh di sini juga untuk dibaca dan dirangkum tanpa transkripsi ulang.',

  pitch1Title: '100% di perangkat Anda',
  pitch1Body:
    'Model Whisper diunduh sekali ke cache browser, lalu berjalan lokal dan bisa dipakai offline.',
  pitch2Title: 'Timestamp per kata',
  pitch2Body:
    'Klik waktu mana saja untuk melompat ke momen di rekaman. Ekspor ke MD, SRT, VTT, TXT, atau JSON.',
  pitch3Title: 'Cepat untuk rapat singkat',
  pitch3Body:
    'Cocok untuk memo suara, wawancara pendek, atau rapat singkat tanpa repot instalasi.',

  companionTitle: 'Punya rekaman berjam-jam atau butuh label pembicara?',
  companionBody:
    'Gunakan T-Meet Desktop untuk rapat panjang, pemisahan pembicara otomatis (diarization), ' +
    'istilah khusus (glossary), format MKV/AVI via FFmpeg, dan akselerasi GPU MLX/CUDA.',
  companionCta: 'Dapatkan T-Meet Desktop ↗',

  fieldModel: 'Model',
  fieldLanguage: 'Bahasa transkrip',
  languageHint: 'Mengunci bahasa lebih akurat daripada deteksi otomatis.',
  downloadNoteA: 'Unduhan pertama untuk model ini: ',
  downloadNoteB: '. Setelah itu tersimpan di cache browser dan tidak diunduh lagi.',
  start: 'Mulai transkrip',
  startAll: (n: number) => `Mulai semua (${n})`,

  stateQueued: 'menunggu',
  stateDecoding: 'membaca audio',
  stateLoading: 'mengunduh model',
  stateRunning: 'menranskrip',
  stateDone: 'selesai',
  stateError: 'gagal',
  stateCancelled: 'dibatalkan',

  cancel: 'Batalkan',
  remove: 'Hapus',
  retry: 'Coba lagi',
  failed: 'Gagal',
  cancelledTitle: 'Dibatalkan',

  readingAudio: 'Membaca audio dari berkas…',
  preparingModel: 'Menyiapkan model…',
  downloadingA: 'Mengunduh model — ',
  downloadingOf: ' dari ',
  modelReady: 'Model siap. Mulai menranskrip…',
  stopping: 'Menghentikan…',
  cancelledBefore: 'Dibatalkan sebelum mulai.',
  cancelledClean: 'Dibatalkan. Tidak ada transkrip separuh jadi yang disimpan.',
  finishedIn: (d: string) => `Selesai dalam ${d}`,
  openedFromJson: 'Dibuka dari berkas .json',
  openedFromTranscript: 'Diimpor dari berkas transkrip',

  progress: 'Kemajuan',
  duration: 'Durasi',
  speed: 'Kecepatan',
  remaining: 'Sisa',
  partialTitle: 'Hasil sementara — belum dirapikan jadi paragraf:',

  search: 'Cari di transkrip…',
  searchNone: 'tidak ada',
  searchHits: (n: number) => `${n} segmen`,
  followPlayback: 'Ikuti pemutaran',
  jumpTo: 'Lompat ke bagian ini',
  words: 'Kata',
  model: 'Model',
  language: 'Bahasa',
  finishedInLabel: 'Selesai dalam',
  speakers: 'Pembicara',
  realtimeSuffix: 'realtime',
  noSpeech: 'Tidak ada ucapan yang terdeteksi.',

  errOOM:
    'Kehabisan memori browser. Coba model lebih kecil, tutup tab lain, atau gunakan T-Meet Desktop untuk rekaman panjang.',
  errNetwork: (raw: string) =>
    `Gagal mengunduh model: ${raw}. Periksa koneksi lalu coba lagi — bagian yang sudah terunduh tidak hilang.`,
  errUnsupported: (name: string) =>
    `Browser ini tidak bisa membaca "${name}". Coba ekspor ke MP4, M4A, MP3, atau WAV — ` +
    'atau pakai T-Meet Desktop yang memakai FFmpeg dan mendukung semua format.',
  errBadJson: (name: string, why: string) => `Tidak bisa membuka ${name}: ${why}`,
  errWorker: 'Worker berhenti tak terduga.',

  modelNotes: {
    base: 'Paling ringan. Cepat untuk memo singkat atau mencoba alur kerja.',
    small: 'Titik seimbang. Pilihan bawaan yang ideal untuk rapat singkat.',
  } as Record<string, string>,

  langNames: {
    '': 'Deteksi otomatis',
    id: 'Indonesia',
    en: 'Inggris',
    jv: 'Jawa',
    su: 'Sunda',
    ms: 'Melayu',
    zh: 'Mandarin',
    ar: 'Arab',
    ja: 'Jepang',
    ko: 'Korea',
  } as Record<string, string>,

  footerA:
    'T-Meet Web — berkas Anda tidak pernah meninggalkan perangkat ini; model Whisper berjalan lokal di browser.',
  footerB: 'Untuk rekaman berjam-jam, pemisahan pembicara, dan kecepatan native, gunakan ',
  footerLink: 'T-Meet Desktop',

  unitHour: 'jam',
  unitMinute: 'menit',
  unitSecond: 'detik',

  aiTitle: 'AI Insights & MoM',
  aiSub: 'Buat ringkasan eksekutif, key insights, keputusan, dan action items langsung dari browser (Gemini / OpenAI BYOK atau LM Studio lokal).',
  aiProvider: 'Provider AI',
  aiModel: 'Model',
  aiBaseUrl: 'Endpoint URL',
  aiApiKey: 'API Key',
  aiApiKeyPh: 'Masukkan API key…',
  aiGenerate: 'Buat Insight & MoM',
  aiRegenerate: 'Buat ulang',
  aiGenerating: 'Menganalisis transkrip…',
  aiCopyMd: 'Salin Markdown',
  aiCopied: 'Tersalin!',
  aiDownload: 'Unduh .mom.md',
  aiDownloadDocx: 'Unduh .mom.docx',
  aiCopyPrompt: 'Salin Prompt',
  aiSaved: 'Tersimpan di browser (IndexedDB)',
  aiProviders: {
    opencode: 'OpenCode Free (Gratis · Tanpa API Key)',
    hosted: 'T-Meet Cloud Free (Gratis · Tanpa API Key)',
    gemini: 'Gemini API (API Mandiri / BYOK)',
    openai: 'OpenAI-Compatible (API Mandiri / OpenRouter)',
    lmstudio: 'LM Studio (Lokal)',
  } as Record<string, string>,
}

export type Dict = typeof id
