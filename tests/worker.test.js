// Tests that the deploy worker hands every request to the asset binding.
import { describe, expect, test } from 'bun:test'
import worker from '../worker/index.js'

describe('worker fetch', () => {
  test('passes the request to env.ASSETS.fetch', async () => {
    const request = new Request('https://example.com/page')
    let received = null
    const env = {
      ASSETS: {
        fetch: (inner) => {
          received = inner
          return new Response('asset body', { status: 200 })
        },
      },
    }

    const response = await worker.fetch(request, env)

    expect(received).toBe(request)
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('asset body')
  })

  test('returns the asset status untouched', async () => {
    const request = new Request('https://example.com/missing')
    const env = { ASSETS: { fetch: async () => new Response('not found', { status: 404 }) } }

    const response = await worker.fetch(request, env)
    expect(response.status).toBe(404)
  })
})
