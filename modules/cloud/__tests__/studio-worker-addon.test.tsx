import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, renderHook, screen } from '@testing-library/react'
import { AddonsSection } from '@/modules/cloud/components/addons-section'
import { useStudioWorkerAddon, type useServiceAddon } from '@/modules/cloud/hooks/use-service-addon'
import {
  ADDONS,
  studioWorkerListed,
  type AddonControl,
  type AddonId,
} from '@/modules/cloud/lib/addons'
import { isVisitableService, serviceInstanceLabel } from '@/modules/cloud/lib/service-label'
import type { CloudEnvironmentService, CloudEnvironmentServiceType } from '@/modules/cloud/types'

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

const enableService = vi.fn().mockResolvedValue(undefined)
const disableService = vi.fn().mockResolvedValue(undefined)

const worker = (enabled: boolean): CloudEnvironmentService => ({
  type: 'STUDIO_WORKER',
  prefix: 'studio-worker',
  enabled,
  url: null,
  status: 'ACTIVE',
  version: null,
  selectedRessource: null,
})

/** The add-on as the environment's page gets it, and its row. */
const renderRow = (environmentId: string, services: CloudEnvironmentService[] = []) => {
  const { result } = renderHook(() =>
    useStudioWorkerAddon({ environmentId, services, enableService, disableService }),
  )
  const off: AddonControl = { enabled: false, toggle: vi.fn() }
  const addons = Object.fromEntries(ADDONS.map((a) => [a.id, off])) as Record<AddonId, AddonControl>
  render(
    <AddonsSection
      environmentStatus="READY"
      addons={{ ...addons, studioWorker: result.current }}
    />,
  )
  return {
    control: result.current,
    row: screen.queryByRole('switch', { name: /toggle studio worker/i }),
  }
}

describe('the Studio Worker add-on', () => {
  beforeEach(() => vi.clearAllMocks())

  it('hidden unless listed', () => {
    expect(renderRow(LISTED).row).toBeNull()
  })

  it('is hidden in an environment that is not on the list', () => {
    listEnvironments(LISTED)
    expect(renderRow('another-environment').row).toBeNull()
    expect(renderRow('another-environment', [worker(false)]).row).toBeNull()
  })

  it('is offered in a listed environment, with what it costs', async () => {
    listEnvironments(`someone-else, ${LISTED}`)
    const { row, control } = renderRow(LISTED)
    expect(row).not.toBeNull()
    expect(
      screen.queryByText(
        'Builds the apps you describe in WorkOS Studio, two at a time, closed off from everything else. Takes up to 9 GB of memory per build and 100 GB of disk. Switching it off keeps the projects.',
      ),
    ).not.toBeNull()
    await control.toggle(true)
    expect(enableService).toHaveBeenCalledWith('STUDIO_WORKER', 'studio-worker')
  })

  it('can be switched off, not on again, once the environment left the list', async () => {
    const { row, control } = renderRow(LISTED, [worker(true)])
    expect(row?.getAttribute('data-state')).toBe('checked')
    await control.toggle(true)
    expect(enableService).not.toHaveBeenCalled()
    await control.toggle(false)
    expect(disableService).toHaveBeenCalledWith('STUDIO_WORKER', 'studio-worker')
  })

  it('lists nobody for an empty setting or an empty id', () => {
    listEnvironments(' , ')
    expect(studioWorkerListed('')).toBe(false)
    expect(studioWorkerListed(LISTED)).toBe(false)
  })
})

it('the Studio Worker has no switch that skips the list', () => {
  // The compiler's part: `useServiceAddon` must go on refusing the type.
  // @ts-expect-error: the Studio Worker has a hook of its own
  const type: Parameters<typeof useServiceAddon>[0]['type'] = 'STUDIO_WORKER'
  expect(type).toBeTruthy()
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
