import { omit } from 'remeda'
import type { ConnectInstance, DefaultDrive, PHConnectRuntimeConfig } from './types'

/*
  Connect's client mode (@powerhousedao/reactor-router): shared drives are read
  and written on their Switchboard, and the browser keeps no copy of them. Four
  settings belong together for it, so one switch sets them all.
*/

const hostOf = (url: string): string | null => (URL.canParse(url) ? new URL(url).host : null)

const isOn = (url: string, hosts: readonly string[]): boolean => {
  const host = hostOf(url)
  return host !== null && hosts.includes(host)
}

export function isClientMode(config: PHConnectRuntimeConfig): boolean {
  return config.instance?.reactorClient === 'router'
}

/** The name under which Connect knows the Switchboard on one of these hosts. */
function backendOn(config: PHConnectRuntimeConfig, hosts: readonly string[]): string | null {
  return config.instance?.remoteBackends?.find(({ url }) => isOn(url, hosts))?.name ?? null
}

const served = (drive: DefaultDrive, backend: string): DefaultDrive => ({
  ...drive,
  backend,
  sync: false,
})

/**
 * With client mode for every default drive on the environment's own Switchboard,
 * which answers on `hosts`. Null if there is none: Connect is told a Switchboard
 * by the address of a drive on it. Other drives stay as they are.
 */
export function withClientMode(
  config: PHConnectRuntimeConfig,
  hosts: readonly string[],
): PHConnectRuntimeConfig | null {
  const drives = config.drives?.defaultDrives ?? []
  const own = drives.find(({ url }) => isOn(url, hosts))
  if (!own) return null
  const backends = config.instance?.remoteBackends ?? []
  const names = new Set(backends.map(({ name }) => name))
  let name = backendOn(config, hosts)
  const isNew = name === null
  if (name === null) {
    name = 'switchboard'
    for (let i = 2; names.has(name); i++) name = `switchboard-${i}`
  }
  const backend = name
  return {
    ...config,
    instance: {
      ...config.instance,
      reactorClient: 'router',
      remoteBackends: isNew ? [...backends, { name: backend, url: own.url }] : backends,
    },
    drives: {
      ...config.drives,
      defaultDrives: drives.map((drive) =>
        isOn(drive.url, hosts) ? served(drive, backend) : drive,
      ),
    },
  }
}

/** As it was before: each default drive is copied into the browser again. */
export function withoutClientMode(config: PHConnectRuntimeConfig): PHConnectRuntimeConfig {
  const instance = omit(config.instance ?? {}, ['reactorClient', 'remoteBackends'])
  const defaultDrives = config.drives?.defaultDrives?.map((drive) =>
    omit(drive, ['backend', 'sync']),
  )
  return {
    ...omit(config, ['instance']),
    ...(Object.keys(instance).length > 0 && { instance }),
    ...(defaultDrives && { drives: { ...config.drives, defaultDrives } }),
  }
}

/**
 * A default drive that somebody has just entered gets what the others have. The
 * same object if there is nothing to do.
 */
export function withDriveServed(
  config: PHConnectRuntimeConfig,
  hosts: readonly string[],
  index: number,
): PHConnectRuntimeConfig {
  const drives = config.drives?.defaultDrives ?? []
  const drive = drives.at(index)
  const backend = backendOn(config, hosts)
  if (!isClientMode(config) || !backend || !drive || drive.backend || !isOn(drive.url, hosts)) {
    return config
  }
  return {
    ...config,
    drives: {
      ...config.drives,
      defaultDrives: drives.map((one, i) => (i === index ? served(one, backend) : one)),
    },
  }
}

export type ConfigIssue = { path: (string | number)[]; message: string }

/**
 * Settings that don't fit together: Connect wouldn't open with them, or would go
 * on copying a drive. MIRRORS `clientModeIssues` in vetra-cloud-package,
 * runtime-config-validation.ts, which refuses them when they are saved.
 */
export function clientModeIssues(config: {
  instance?: Pick<ConnectInstance, 'reactorClient' | 'remoteBackends'>
  drives?: { defaultDrives?: DefaultDrive[] }
}): ConfigIssue[] {
  const issues: ConfigIssue[] = []
  const at = ['instance', 'remoteBackends']
  const names = new Set<string>()
  for (const [i, { name }] of (config.instance?.remoteBackends ?? []).entries()) {
    if (names.has(name)) {
      issues.push({ path: [...at, i, 'name'], message: `"${name}" is there already` })
    }
    names.add(name)
  }
  if (config.instance?.reactorClient === 'router' && names.size === 0) {
    issues.push({ path: at, message: 'the router needs at least one' })
  }
  for (const [i, { backend, sync }] of (config.drives?.defaultDrives ?? []).entries()) {
    const path = ['drives', 'defaultDrives', i]
    if (backend !== undefined && !names.has(backend)) {
      const message = `there is no "${backend}" among instance.remoteBackends`
      issues.push({ path: [...path, 'backend'], message })
    }
    if (sync === false && backend === undefined) {
      const message = 'false needs a backend that serves the drive'
      issues.push({ path: [...path, 'sync'], message })
    }
  }
  return issues
}
