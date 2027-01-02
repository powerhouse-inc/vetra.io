// @vitest-environment node
import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET as manifest } from '../manifest/route'
import { GET as packages } from '../packages/route'
import { GET as versions } from '../versions/route'

afterEach(() => vi.unstubAllGlobals())

const ROUTES = { manifest, packages, versions }
const ask = (route: keyof typeof ROUTES, params: Record<string, string>) =>
  ROUTES[route](
    new NextRequest(`http://localhost/api/registry/${route}?${new URLSearchParams(params)}`),
  )

describe.each(['manifest', 'packages', 'versions'] as const)('GET /api/registry/%s', (route) => {
  it.each([
    ['https://example.com', '@a/b'],
    ['http://169.254.169.254', '@a/b'],
  ])('fetches nothing from %s', async (registry, name) => {
    const fetched = vi.fn(() => Response.json({}))
    vi.stubGlobal('fetch', fetched)
    const res = await ask(route, { registry, package: name })
    expect(res.status).toBe(400)
    expect(fetched).not.toHaveBeenCalled()
  })

  it('asks our registry, and follows it nowhere else', async () => {
    const fetched = vi.fn((_url: string, _init?: RequestInit) => Response.json({ versions: {} }))
    vi.stubGlobal('fetch', fetched)
    await ask(route, { registry: 'https://registry.vetra.io/', package: '@powerhousedao/vetra' })
    expect(fetched).toHaveBeenCalled()
    for (const [url, init] of fetched.mock.calls) {
      expect(new URL(url).origin).toBe('https://registry.vetra.io')
      expect(init?.redirect).toBe('error')
    }
  })
})

describe.each(['manifest', 'versions'] as const)('GET /api/registry/%s, the package', (route) => {
  it.each(['/example.com/x', '../../x', 'a?b'])('refuses %s', async (name) => {
    const fetched = vi.fn(() => Response.json({}))
    vi.stubGlobal('fetch', fetched)
    expect(
      (await ask(route, { registry: 'https://registry.vetra.io', package: name })).status,
    ).toBe(400)
    expect(fetched).not.toHaveBeenCalled()
  })
})

it('refuses a version that is none', async () => {
  const fetched = vi.fn(() => Response.json({}))
  vi.stubGlobal('fetch', fetched)
  const res = await ask('manifest', {
    registry: 'https://registry.vetra.io',
    package: 'a',
    version: '../../x',
  })
  expect(res.status).toBe(400)
  expect(fetched).not.toHaveBeenCalled()
})
