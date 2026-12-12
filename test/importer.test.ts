import { describe, expect, it } from 'vitest'
import { isImportable, parseTranscriptFile } from '../src/core/importer'

const TEAMS_VTT = `WEBVTT

a1b2c3d4-0001/12-0
00:00:01.000 --> 00:00:04.500
<v Budi Santoso>Selamat pagi semuanya.</v>

a1b2c3d4-0001/13-0
00:00:04.500 --> 00:00:07.000
<v Budi Santoso>Kita mulai bahas target Q3.</v>

a1b2c3d4-0002/1-0
00:00:07.200 --> 00:00:10.000
<v Sari Dewi>Siap, saya kirim draft laporan hari Jumat.</v>
`

const SRT = `1
00:00:00,000 --> 00:00:03,000
[SPEAKER_00]
Halo semua

2
00:01:05,250 --> 00:01:09,000
[SPEAKER_01]
Oke lanjut
`

describe('transcript import', () => {
  it('reads Teams VTT with speakers and joins same-speaker cues', () => {
    const tr = parseTranscriptFile('rapat.vtt', TEAMS_VTT)
    expect(tr.backend).toBe('import')
    expect(tr.speakers).toEqual(['Budi Santoso', 'Sari Dewi'])
    expect(tr.segments).toHaveLength(2)
    expect(tr.segments[0]!.text).toBe('Selamat pagi semuanya. Kita mulai bahas target Q3.')
    expect(tr.segments[0]!.end).toBe(7)
    expect(tr.duration).toBe(10)
  })

  it('reads SRT with bracket speakers', () => {
    const tr = parseTranscriptFile('x.srt', SRT)
    expect(tr.segments.map((s) => s.speaker)).toEqual(['SPEAKER_00', 'SPEAKER_01'])
    expect(tr.segments[1]!.start).toBe(65.25)
  })

  it('reads T-Meet style .txt', () => {
    const tr = parseTranscriptFile('n.txt', '[00:00:00] Budi: Pembukaan.\n[00:00:30] Sari: Laporan.\n[01:02:03] Budi: Penutup.\n')
    expect(tr.segments.map((s) => s.speaker)).toEqual(['Budi', 'Sari', 'Budi'])
    expect(tr.segments[2]!.start).toBe(3723)
    expect(tr.segments[0]!.end).toBe(30)
  })

  it('reads plain text and rejects empty files', () => {
    const tr = parseTranscriptFile('n.txt', '﻿Catatan tanpa waktu.\nBaris kedua.\n')
    expect(tr.diarized).toBe(false)
    expect(tr.segments[0]!.text).toContain('Baris kedua.')
    expect(() => parseTranscriptFile('x.vtt', 'WEBVTT\n\n')).toThrow()
  })

  it('recognises importable names', () => {
    expect(isImportable('Rapat.VTT')).toBe(true)
    expect(isImportable('rapat.mp4')).toBe(false)
  })
})
