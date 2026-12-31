import { defaultPackageRegistry } from '@/modules/cloud/switchboard-url'

/**
 * The registries this website's server asks on behalf of a visitor. The browser
 * names the registry of the environment it shows; anything but ours is refused.
 */
const OWN_REGISTRIES = ['https://registry.vetra.io', 'https://registry.dev.vetra.io']

/** The registry's origin when it is one of ours, else null. */
export function ownRegistry(value: string | null): string | null {
  const asked = originOf(value)
  if (!asked) return null
  const own = [...OWN_REGISTRIES, defaultPackageRegistry(), process.env.NEXT_PUBLIC_REGISTRY_URL]
  return own.some((registry) => originOf(registry) === asked) ? asked : null
}

/** An npm name, with or without a scope: never a path or another host. */
export function isPackageName(value: string | null): value is string {
  return (
    !!value && /^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/i.test(value)
  )
}

/** A version or a dist-tag, as it goes into a registry path. */
export function isVersionOrTag(value: string): boolean {
  return /^[a-z0-9][a-z0-9._+-]*$/i.test(value)
}

function originOf(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    const { protocol, origin } = new URL(value)
    return protocol === 'https:' || protocol === 'http:' ? origin : null
  } catch {
    return null
  }
}
