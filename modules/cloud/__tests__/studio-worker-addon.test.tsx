import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, renderHook, screen } from '@testing-library/react'
import { AddonsSection } from '@/modules/cloud/components/addons-section'
import { useServiceAddon } from '@/modules/cloud/hooks/use-service-addon'
import {
  ADDONS,
  studioWorkerListed,
  type AddonControl,
  type AddonId,
} from '@/modules/cloud/lib/addons'
import { isVisitableService, serviceInstanceLabel } from '@/modules/cloud/lib/service-label'
import type { CloudEnvironmentServiceType } from '@/modules/cloud/types'

type WindowWithEnv = { __ENV?: Record<string, string> }

const listEnvironments = (value: string) => {
  ;(window as unknown as WindowWithEnv).__ENV = {
    NEXT_PUBLIC_STUDIO_WORKER_ENVIRONMENTS: value,
  }
}

afterEach(() => {
  delete (window as unknown as WindowWithEnv).__ENV
})

const LISTED = 'c497cfbd-0000-4000-8000-000000000001'

/** The add-ons of an environment's page, as far as the Studio Worker's row goes. */
const renderRow = (documentId: string) => {
  const { result } = renderHook(() =>
    useServiceAddon({
      services: [],
      type: 'STUDIO_WORKER',
      prefix: 'studio-worker',
      enableService: vi.fn(),
      disableService: vi.fn(),
      hidden: !studioWorkerListed(documentId),
    }),
  )
  const off: AddonControl = { enabled: false, toggle: vi.fn() }
  const addons = Object.fromEntries(ADDONS.map((a) => [a.id, off])) as Record<AddonId, AddonControl>
  render(
    <AddonsSection
      environmentStatus="READY"
      addons={{ ...addons, studioWorker: result.current }}
    />,
  )
  return screen.queryByRole('switch', { name: /toggle studio worker/i })
}

describe('the Studio Worker add-on', () => {
  it('hidden unless listed', () => {
    expect(renderRow(LISTED)).toBeNull()
  })

  it('is hidden in an environment that is not on the list', () => {
    listEnvironments(LISTED)
    expect(renderRow('another-environment')).toBeNull()
  })

  it('is offered in a listed environment, with what it costs', () => {
    listEnvironments(`someone-else, ${LISTED}`)
    expect(renderRow(LISTED)).not.toBeNull()
    expect(
      screen.queryByText(
        'Builds the apps you describe in WorkOS Studio, two at a time, closed off from everything else. Takes up to 9 GB of memory per build and 100 GB of disk. Switching it off keeps the projects.',
      ),
    ).not.toBeNull()
  })

  it('lists nobody for an empty setting or an empty id', () => {
    listEnvironments(' , ')
    expect(studioWorkerListed('')).toBe(false)
    expect(studioWorkerListed(LISTED)).toBe(false)
  })
})

it('every service type has a label and an icon', () => {
  // The compiler asks for a new type here, and the test for its label.
  const labels = {
    CONNECT: 'Connect',
    SWITCHBOARD: 'Switchboard',
    FUSION: 'Fusion',
    CLINT: 'Agent',
    DOCLING: 'Document Conversion',
    PAPERLESS: 'Document Archive',
    SPECKLE: '3D Models',
    LIVEKIT: 'LiveKit',
    LIVEKIT_RECORDING: 'LiveKit Recording',
    STUDIO_WORKER: 'Studio Worker',
  } satisfies Record<CloudEnvironmentServiceType, string>
  for (const [type, label] of Object.entries(labels)) {
    expect(serviceInstanceLabel({ type })).toBe(label)
  }
  for (const addon of ADDONS) expect(addon.icon).toBeTruthy()
  expect(isVisitableService({ type: 'STUDIO_WORKER' })).toBe(false)
})
