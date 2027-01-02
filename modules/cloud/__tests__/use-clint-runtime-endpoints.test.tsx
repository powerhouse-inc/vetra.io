import { describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

const renown = { getBearerToken: vi.fn() }
vi.mock('@powerhousedao/reactor-browser', () => ({ useRenown: () => renown }))
vi.mock('@/modules/cloud/graphql', () => ({
  getAuthToken: vi.fn().mockResolvedValue('tok'),
  fetchClintRuntimeEndpointsByEnv: vi.fn().mockResolvedValue([{ prefix: 'agent', endpoints: [] }]),
}))

import { fetchClintRuntimeEndpointsByEnv } from '@/modules/cloud/graphql'
import { useClintRuntimeEndpoints } from '@/modules/cloud/hooks/use-clint-runtime-endpoints'

describe('useClintRuntimeEndpoints', () => {
  it('asks as the signed-in user', async () => {
    const { result } = renderHook(() => useClintRuntimeEndpoints('sub', 'env-1'))
    await waitFor(() => expect(Object.keys(result.current.byPrefix)).toEqual(['agent']))
    expect(fetchClintRuntimeEndpointsByEnv).toHaveBeenCalledWith('sub', 'env-1', 'tok')
  })
})
