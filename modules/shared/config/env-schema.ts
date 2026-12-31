import { z } from 'zod'

export const envSchema = z.object({
  // private env variables
  HOMEPAGE_REMOTE_URL: z.url({
    error: 'Must be a valid URL (e.g., https://example.com) pointing to the hosted homepage.',
  }),

  // Curated allowlist for the package library: comma-separated npm package
  // names that get a "Powerhouse Recommended" badge and the recommended-only
  // default view at /packages. Server-only (no NEXT_PUBLIC_ prefix, never
  // reaches window.__ENV). Unset/empty = no curation.
  PACKAGES_RECOMMENDED: z.string().optional(),

  // public env variables
  NEXT_PUBLIC_SWITCHBOARD_URL: z.url({
    error:
      'Must be a valid URL (e.g., https://switchboard.example.com/graphql) for the Switchboard API.',
  }),

  // Cloud Switchboard supergraph: environments, apps, and the vetra-licensing subgraph
  // (vetraPublisher / vetraSubscriptions) behind the studio licence gate and the
  // licensing UI. Falls back to NEXT_PUBLIC_SWITCHBOARD_URL.
  NEXT_PUBLIC_CLOUD_SWITCHBOARD_URL: z
    .url({ error: 'Must be a valid URL for the cloud Switchboard GraphQL API.' })
    .optional(),
  NEXT_PUBLIC_RENOWN_URL: z
    .url({ error: 'Must be a valid URL for the Renown service.' })
    .optional(),

  // Dedicated Renown switchboard that issues/verifies auth credentials (in-page
  // sign-in). Distinct from the data API; defaults to switchboard.renown.vetra.io.
  NEXT_PUBLIC_RENOWN_SWITCHBOARD_URL: z
    .url({ error: 'Must be a valid URL for the Renown switchboard GraphQL API.' })
    .optional(),

  // GitHub App slug, used to build the app install URL (e.g. "vetra-studio").
  NEXT_PUBLIC_GITHUB_APP_SLUG: z.string().optional(),

  // Package registry a newly-created Vetra Studio publishes/installs against
  // (stamped as the env's defaultPackageRegistry + the CLINT config registry).
  // Per-deployment so prod studios use the prod registry and staging uses dev.
  // Falls back to the bundled default (registry.vetra.io, prod) when unset.
  NEXT_PUBLIC_STUDIO_REGISTRY: z
    .url({ error: 'Must be a valid URL for the studio package registry.' })
    .optional(),

  // Max studios/products a single user may create. Integer as a string; unset,
  // "0", negative, or non-numeric means no limit. Read at runtime by
  // maxStudiosPerUser(). Prod sets "3"; staging/local omit it (unlimited).
  NEXT_PUBLIC_MAX_STUDIOS_PER_USER: z.string().optional(),

  // "true" shows "Make it an app" on Studio cards. Set only once the backend's
  // managed GitHub org (VETRA_APPS_MANAGED_*) is configured. Read by
  // studioAppsEnabled().
  NEXT_PUBLIC_STUDIO_APPS_ENABLED: z.string().optional(),

  // Ids of the environments that are offered the "Studio Worker" add-on, with
  // commas. Unset or empty: none. Vetra's Switchboard keeps its own list
  // (STUDIO_WORKER_ENVIRONMENTS), which is the one that counts.
  NEXT_PUBLIC_STUDIO_WORKER_ENVIRONMENTS: z.string().optional(),
})
