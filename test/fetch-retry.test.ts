import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchWithRetry } from '../src/runtime/utils/fetch-retry'

describe('fetchWithRetry', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('does not log headers or body when all retries fail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(fetchWithRetry('https://example.supabase.co/rest/v1/todos?select=*', {
      method: 'GET',
      headers: { apikey: 'secret-key', Authorization: 'Bearer secret-token' },
      body: JSON.stringify({ secret: 'secret-body' }),
    })).rejects.toThrow('network')

    expect(error).toHaveBeenCalledTimes(1)
    expect(error.mock.calls[0]![2]).toEqual({ method: 'GET' })
  })

  it('retries a failed GET', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValue(new Response('[]'))
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    await fetchWithRetry('https://example.supabase.co/rest/v1/todos?select=*')

    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('does not retry a failed POST, so a write that reached the server is not sent again', async () => {
    const fetch = vi.fn().mockRejectedValue(new Error('network'))
    vi.stubGlobal('fetch', fetch)

    await expect(fetchWithRetry('https://example.supabase.co/rest/v1/todos', {
      method: 'POST',
      body: JSON.stringify({ title: 'once' }),
    })).rejects.toThrow('network')

    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
