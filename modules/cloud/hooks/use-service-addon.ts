'use client'

import { useCallback } from 'react'

import { studioWorkerListed, STUDIO_WORKER_PREFIX, type AddonControl } from '../lib/addons'
import type { CloudEnvironmentService } from '../types'

type ServiceAddonType =
  'DOCLING' | 'PAPERLESS' | 'SPECKLE' | 'LIVEKIT' | 'LIVEKIT_RECORDING' | 'STUDIO_WORKER'

/** The Studio Worker isn't for every environment: it has its own hook. */
type OpenAddonType = Exclude<ServiceAddonType, 'STUDIO_WORKER'>

type Params = {
  services: CloudEnvironmentService[] | undefined
  type: ServiceAddonType
  prefix: string
  enableService: (type: ServiceAddonType, prefix: string) => Promise<void>
  disableService: (type: ServiceAddonType, prefix: string) => Promise<void>
  /** The add-on's web UI, for add-ons that serve one. */
  href?: string
  hrefLabel?: string
  /** Why it can't be switched on now; switching it off always works. */
  blocked?: string
}

// An add-on every environment is offered.
export function useServiceAddon(params: Params & { type: OpenAddonType }): AddonControl {
  return useAddonService(params)
}

type StudioWorkerParams = Pick<Params, 'services' | 'enableService' | 'disableService'> & {
  environmentId: string
}

// Offered to the listed environments. One that has it on and isn't listed (any
// more) keeps the row, to switch it off, not on again.
export function useStudioWorkerAddon({
  environmentId,
  services,
  enableService,
  disableService,
}: StudioWorkerParams): AddonControl {
  const listed = studioWorkerListed(environmentId)
  const addon = useAddonService({
    services,
    type: 'STUDIO_WORKER',
    prefix: STUDIO_WORKER_PREFIX,
    enableService,
    disableService,
  })
  return {
    ...addon,
    hidden: !listed && !addon.enabled,
    toggle: async (next) => {
      if (listed || !next) await addon.toggle(next)
    },
  }
}

// An add-on that is a plain on/off service in the env document: no version,
// no size, and at most its own fixed host (href).
function useAddonService({
  services,
  type,
  prefix,
  enableService,
  disableService,
  href,
  hrefLabel,
  blocked,
}: Params): AddonControl {
  const enabled = services?.find((s) => s.type === type)?.enabled ?? false

  const toggle = useCallback(
    async (next: boolean) => {
      if (next) await enableService(type, prefix)
      else await disableService(type, prefix)
    },
    [type, prefix, enableService, disableService],
  )

  return { enabled, toggle, href, hrefLabel, unavailable: enabled ? undefined : blocked }
}
