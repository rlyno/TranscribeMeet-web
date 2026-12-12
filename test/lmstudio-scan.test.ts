import { afterEach, describe, expect, it, vi } from 'vitest'
import { scanLMStudioModels } from '../src/core/ai'

afterEach(() => vi.unstubAllGlobals())

describe('scanLMStudioModels', () => {
  it('menawarkan model chat saja, yang dimuat di depan', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      data: [
        { id: 'phonon-40m', type: 'llm', publisher: 'model-extension-pack', state: 'loaded' },
        { id: 'qwen', type: 'vlm', state: 'not-loaded' },
        { id: 'gemma', type: 'llm', state: 'loaded' },
        { id: 'nomic-embed', type: 'embeddings', state: 'not-loaded' },
      ],
    }))))
    expect(await scanLMStudioModels('http://localhost:1234/v1')).toEqual(['gemma', 'qwen'])
  })

  it('null bila server tidak menjawab', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    expect(await scanLMStudioModels('http://localhost:1234/v1')).toBeNull()
  })
})
