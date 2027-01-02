/**
 * Runtime config types — mirror the powerhouse.config.json schema's `connect.*`
 * subtree. Source of truth: ph-monorepo
 *   packages/builder-tools/connect-utils/runtime-config.schema.json
 *   packages/shared/connect/runtime-config.ts
 *
 * Only the `connect.*` block is user-editable from this UI; the surrounding
 * top-level fields (schemaVersion, packages, packageRegistryUrl, localPackage)
 * are managed elsewhere (package manager, env creation flow, build pipeline).
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export type PreserveStrategy = 'preserve-all' | 'preserve-by-url-and-detach'

export type DriveSection = {
  enabled: boolean
  allowAdd: boolean
  allowDelete: boolean
}

export type DefaultDrive = {
  url: string
  name?: string | null
  icon?: string | null
  /** Client mode: which of `instance.remoteBackends` serves it. */
  backend?: string
  /** Client mode: `false` for no copy in the browser. */
  sync?: boolean
}

/** A Switchboard that Connect reads and writes drives on. */
export type RemoteBackend = {
  name: string
  /** The address of any drive on it. */
  url: string
  requestTimeoutMs?: number
  breaker?: false | { failures?: number; openMs?: number }
  realtime?: boolean
}

/**
 * Which reactor Connect runs. `router` is its client mode. The source of truth
 * is `connectRuntimeInstanceSchema` in packages/shared/connect/
 * connect-config-schema.ts: the published JSON Schema leaves these out.
 */
export type ConnectInstance = {
  namespace?: string | null
  reactorWorker?: boolean
  reactorClient?: 'in-process' | 'worker' | 'remote' | 'router'
  remoteBackends?: RemoteBackend[]
}

/** Hero image on the empty home screen. URL or path; null/omitted uses the bundled default image. */
export type HomeBackground = string | null

export type ConnectBranding = {
  appName?: string
  homeBackground?: HomeBackground
}

export type ConnectApp = {
  logLevel?: LogLevel
  basePath?: string
  /**
   * Loads `@powerhousedao/workflow` in Connect — the workflow and connection
   * editors plus Workflow Studio. Connect's half of the reactor-side
   * `PH_WORKFLOWS_ENABLED`; neither implies the other.
   */
  workflowsEnabled?: boolean
  /**
   * Show Connect's sign-in gate on every page while nobody is signed in, for
   * an environment whose drives are all private (powerhouse#3525).
   */
  requireSignIn?: boolean
}

export type ConnectPackages = {
  externalEnabled?: boolean
  liveReload?: boolean
}

export type ConnectDrives = {
  allowAddDrive?: boolean
  defaultDrives?: DefaultDrive[]
  preserveStrategy?: PreserveStrategy
  sections?: {
    remote?: Partial<DriveSection>
    local?: Partial<DriveSection>
  }
}

export type ConnectRenown = {
  url?: string
  networkId?: string
  chainId?: number
}

export type ConnectSentry = {
  /** Sentry DSN URL. null disables Sentry entirely. */
  dsn?: string | null
  env?: string
  tracing?: boolean
}

/**
 * The reactor's own permission checks. They have to be the same on the
 * Switchboard (`REACTOR_DOCUMENT_DECISIONS`, `REACTOR_AUTH_*`), and each needs
 * the one before it.
 */
export type ConnectReactor = {
  featureFlags?: {
    documentDecisions?: boolean
    authEnforcement?: boolean
    authGroups?: boolean
    authConditions?: boolean
  }
}

export type PHConnectRuntimeConfig = {
  branding?: ConnectBranding
  app?: ConnectApp
  packages?: ConnectPackages
  drives?: ConnectDrives
  renown?: ConnectRenown
  sentry?: ConnectSentry
  /** Only in the JSON view. */
  reactor?: ConnectReactor
  /** The form has one switch for it: see client-mode.ts. */
  instance?: ConnectInstance
}

/**
 * Payload returned by the future `runtimeConfig` query and `setRuntimeConfig`
 * mutation. See RUNTIME-CONFIG-SUBGRAPH-PLAN.md.
 */
export type RuntimeConfigPayload = {
  /** DEFAULT_CONNECT_CONFIG + overrides, fully merged. Always populated. */
  effective: PHConnectRuntimeConfig
  /** Only the keys the user has explicitly set. */
  overrides: PHConnectRuntimeConfig
  schemaVersion: string
  updatedAt: string | null
}
