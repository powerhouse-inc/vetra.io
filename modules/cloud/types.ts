export type CloudEnvironmentServiceType =
  | 'CONNECT'
  | 'SWITCHBOARD'
  | 'FUSION'
  | 'CLINT'
  | 'DOCLING'
  | 'PAPERLESS'
  | 'SPECKLE'
  | 'LIVEKIT'
  | 'LIVEKIT_RECORDING'
  | 'STUDIO_WORKER'

export type ServiceStatus = 'ACTIVE' | 'SUSPENDED' | 'PROVISIONING' | 'BILLING_ISSUE'

export type CloudResourceSize =
  'VETRA_AGENT_S' | 'VETRA_AGENT_M' | 'VETRA_AGENT_L' | 'VETRA_AGENT_XL' | 'VETRA_AGENT_XXL'

/**
 * Mirrors `VetraCloudServiceEnv` in the document model schema (vetra-cloud-
 * package v1). `value` is optional and MUST be null/empty when isSecret is
 * true — the actual secret value lives only in the encrypted tenant_secrets
 * table (written via the vetra-cloud-secrets `setSecret` mutation). The
 * document carries just the NAME for secret entries.
 */
export type CloudServiceEnv = {
  name: string
  value?: string | null
  isSecret?: boolean | null
}

export type ClintEndpointType = 'api-graphql' | 'api-mcp' | 'website'

export type ClintEndpoint = {
  id: string
  type: ClintEndpointType
  port: string
  status?: 'enabled' | 'disabled'
}

/** FUSION app config (doc state `fusion`, set via SET_FUSION_CONFIG). */
export type CloudFusionConfig = {
  /** Harbor repository on cr.vetra.io, without tag (the service version is the tag). */
  image: string | null
  env: CloudServiceEnv[]
  /** Follow the newest Harbor tag matching autoUpdateTagPattern (default `^sha-[0-9a-f]{7,40}$`). */
  autoUpdate: boolean
  autoUpdateTagPattern: string | null
}

export type CloudServiceClintConfig = {
  package: CloudPackage
  env: CloudServiceEnv[]
  serviceCommand: string | null
  selectedRessource: CloudResourceSize | null
}

export type CloudEnvironmentService = {
  type: CloudEnvironmentServiceType
  prefix: string
  enabled: boolean
  url: string | null
  status: ServiceStatus
  version: string | null
  config?: CloudServiceClintConfig | null
  selectedRessource: CloudResourceSize | null
}

export type CloudEnvironmentStatus =
  | 'DRAFT'
  | 'CHANGES_PENDING'
  | 'CHANGES_APPROVED'
  | 'CHANGES_PUSHED'
  | 'DEPLOYING'
  | 'DEPLOYMENt_FAILED'
  | 'READY'
  | 'TERMINATING'
  | 'DESTROYED'
  | 'ARCHIVED'
  | 'STOPPED'

export type DnsRecord = {
  type: string
  host: string
  value: string
}

export type CloudCustomDomain = {
  enabled: boolean
  domain: string | null
  dnsRecords: DnsRecord[]
}

export type CloudPackage = {
  registry: string
  name: string
  version: string | null
}

export type CloudEnvironmentState = {
  /** Lowercased EthereumAddress of the owner; null until claimed via SET_OWNER. */
  owner: string | null
  /** Renown organisation owning the env (document state); absent on older documents. */
  ownerOrgId?: string | null
  /** Vetra App link (document state); absent on standalone envs and older documents. */
  app?: { appId?: string | null } | null
  label: string | null
  genericSubdomain: string | null
  genericBaseDomain: string | null
  customDomain: CloudCustomDomain | null
  defaultPackageRegistry: string | null
  services: CloudEnvironmentService[]
  packages: CloudPackage[]
  status: CloudEnvironmentStatus
  /**
   * Service pinned to the apex of the custom domain — that service's ingress
   * serves `customDomain.domain` directly instead of `<prefix>.<customDomain>`.
   * Populated by the doc model once the `apexService` field is added (rolling
   * update, read-tolerant for now).
   */
  apexService?: CloudEnvironmentServiceType | null
  /**
   * Release channel the environment is subscribed to for auto-updates.
   * When the monorepo publishes a new image on this channel, the observability
   * subgraph dispatches SET_SERVICE_VERSION + APPROVE_CHANGES on this env.
   * null (or undefined on envs created before the field existed) = off.
   */
  autoUpdateChannel?: AutoUpdateChannel | null
  /** FUSION app config; undefined on docs created before the field existed. */
  fusion?: CloudFusionConfig | null
  /**
   * Recurring database backup intent. The frontend writes this via
   * SET_BACKUP_SCHEDULE; a backend job runner reads it and fires
   * `requestEnvironmentDump` on the configured cadence. `null` / `undefined`
   * = scheduled backups disabled (or feature not yet rolled out on this env).
   */
  backupSchedule?: BackupSchedule | null
  /**
   * Connect runtime config — the operator-editable powerhouse.config.json
   * partial (`{ connect: {...}, packageRegistryUrl? }`), stored as a JSON
   * **string** (the doc-model field is a String scalar so it composes in the
   * federated supergraph). Written via SET_RUNTIME_CONFIG; the gitops processor
   * renders it onto the connect pod's PH_CONNECT_CONFIG_JSON env on approve.
   * `null`/`undefined` = no overrides (or feature not yet rolled out).
   */
  runtimeConfig?: string | null
  /**
   * Document id of the Vetra Studio that produced this environment (deployed a
   * package into it). `null`/`undefined` = the studio itself, an env created
   * directly by the user, or a backend that predates the field. Used to group
   * environments under their studio on /user/products.
   */
  studioInstanceId?: string | null
}

export type AutoUpdateChannel = 'DEV' | 'STAGING' | 'LATEST'

export type BackupCadence = 'HOURLY' | 'DAILY' | 'WEEKLY'

/**
 * Why a dump exists: an owner clicked "Create dump" (MANUAL), the backup
 * scheduler fired it (SCHEDULED), or a restore saved the data it was about
 * to replace (PRE_RESTORE).
 */
export type DumpSource = 'MANUAL' | 'SCHEDULED' | 'PRE_RESTORE'

/**
 * Frontend representation of the recurring-backup intent stored on
 * `CloudEnvironmentState.backupSchedule`.
 */
export type BackupSchedule = {
  enabled: boolean
  cadence: BackupCadence
  /** Number of completed scheduled dumps to retain. Default 7; 1–30. */
  retention: number
}

/** What the backend applies when an environment has no schedule set. */
export const DEFAULT_BACKUP_SCHEDULE: BackupSchedule = {
  enabled: true,
  cadence: 'DAILY',
  retention: 7,
}
export type ReleaseTrigger = 'AUTO' | 'MANUAL' | 'ROLLBACK'

export type ReleaseIndexEntry = {
  channel: AutoUpdateChannel
  image: TenantService
  tag: string
  publishedAt: string
  releaseUrl: string | null
}

export type ReleaseHistoryEntry = {
  documentId: string
  tenantId: string | null
  service: TenantService
  fromTag: string | null
  toTag: string
  trigger: ReleaseTrigger
  channel: AutoUpdateChannel | null
  at: string
  releaseUrl: string | null
}

/** Role of an environment inside a Vetra App (read model `app_role`); PLAN serves a plan's shared or own instance. */
export type AppEnvironmentRole = 'PRODUCTION' | 'PREVIEW' | 'PLAN'

/**
 * Link from an environment to the Vetra App that manages it. Present only when
 * the backend exposes `appId` on `myEnvironments` AND the env belongs to an
 * App; standalone envs (and older backends) leave it undefined/null.
 */
export type CloudEnvironmentAppLink = {
  appId: string
  role: AppEnvironmentRole | null
  prNumber: number | null
}

export type CloudEnvironment = {
  id: string
  name: string
  documentType: string
  createdAtUtcIso: string
  lastModifiedAtUtcIso: string
  revision: number
  state: CloudEnvironmentState
  app?: CloudEnvironmentAppLink | null
  /** Renown organisation owning the env; null/absent when personal. */
  ownerOrgId?: string | null
  /** Live ArgoCD status from the list query, so a list card can say Degraded / Down like the detail page. */
  health?: {
    argoSyncStatus: ArgoSyncStatus | null
    argoHealthStatus: ArgoHealthStatus | null
  } | null
}

// Observability types (from vetra-cloud-observability subgraph)

export type ArgoSyncStatus = 'SYNCED' | 'OUT_OF_SYNC' | 'UNKNOWN'
export type ArgoHealthStatus = 'HEALTHY' | 'DEGRADED' | 'PROGRESSING' | 'MISSING' | 'UNKNOWN'
export type PodPhase = 'RUNNING' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'UNKNOWN'
export type EventType = 'NORMAL' | 'WARNING'
export type TenantService =
  | 'CONNECT'
  | 'SWITCHBOARD'
  | 'CLINT'
  | 'FUSION'
  | 'DOCLING'
  | 'PAPERLESS'
  | 'SPECKLE'
  | 'LIVEKIT'
  | 'LIVEKIT_RECORDING'
  | 'STUDIO_WORKER'
export type MetricRange =
  'ONE_MIN' | 'FIVE_MIN' | 'FIFTEEN_MIN' | 'ONE_HOUR' | 'SIX_HOURS' | 'TWENTY_FOUR_HOURS'

export type EnvironmentStatus = {
  tenantId: string
  argoSyncStatus: ArgoSyncStatus
  argoHealthStatus: ArgoHealthStatus
  argoLastSyncedAt: string | null
  argoMessage: string | null
  configDriftDetected: boolean
  tlsCertValid: boolean | null
  tlsCertExpiresAt: string | null
  domainResolves: boolean | null
  updatedAt: string
}

export type Pod = {
  name: string
  service: TenantService | null
  /**
   * Value of the `app.kubernetes.io/component` label set by the chart on every
   * pod it deploys (connect, switchboard, clint, fusion, registry, …). Null
   * for pods that don't carry the label.
   */
  component: string | null
  /**
   * Value of the `clint.vetra.io/agent` label set by the chart on every clint
   * pod. Equals the agent's `prefix`. Non-null only for clint pods.
   */
  agent: string | null
  phase: PodPhase
  ready: boolean
  restartCount: number
  updatedAt: string
}

export type KubeEvent = {
  type: EventType
  reason: string
  message: string
  involvedObject: string
  timestamp: string
}

export type MetricSeries = {
  label: string
  datapoints: Datapoint[]
}

export type Datapoint = {
  timestamp: number
  value: number
}

export type LogEntry = {
  timestamp: number
  line: string
}

/**
 * Endpoints announced by a clint agent at runtime, sourced from the
 * vetra-cloud-observability subgraph's `clintRuntimeEndpointsByEnv`
 * query. The doc model intentionally does not mirror this state.
 */
export type ClintRuntimeEndpointReport = {
  id: string
  type: ClintEndpointType
  port: string
  status: 'enabled' | 'disabled'
  /** ISO timestamp of the most recent announcement. */
  lastSeen: string
}

export type ClintRuntimeEndpointsForPrefix = {
  prefix: string
  endpoints: ClintRuntimeEndpointReport[]
}

// ---------------------------------------------------------------------------
// Database Explorer (vetra-cloud-observability subgraph)
// ---------------------------------------------------------------------------

/**
 * Result of a read-only SQL execution. Cells are serialized to strings for
 * JSON transport; `null` represents a SQL NULL value. `truncatedAt` is set
 * when the server capped the row count (either by the user-supplied limit
 * or the 4 MB payload cap).
 */
export type DatabaseQueryResult = {
  columns: string[]
  rows: (string | null)[][]
  rowCount: number
  truncatedAt: number | null
  executionMs: number
}

export type DatabaseColumnInfo = {
  name: string
  type: string
  nullable: boolean
  default: string | null
  isPrimaryKey: boolean
}

export type DatabaseIndexInfo = {
  name: string
  columns: string[]
  unique: boolean
}

export type DatabaseTableInfo = {
  name: string
  columns: DatabaseColumnInfo[]
  indexes: DatabaseIndexInfo[]
}

export type DatabaseSchemaInfo = {
  name: string
  tables: DatabaseTableInfo[]
  /** true when the table count exceeded the server cap (500). */
  truncated?: boolean
}

export type DatabaseSchema = {
  schemas: DatabaseSchemaInfo[]
}

export type DatabaseDumpStatus = 'PENDING' | 'RUNNING' | 'READY' | 'FAILED'

/**
 * pg_dump export of the env's Postgres. Kept per source by count
 * (manual 5, scheduled per schedule, safety 3), at most 30 days. `downloadUrl` is a 15-min presigned URL
 * minted on every read, only present when status=READY and the file
 * hasn't expired.
 */
export type DatabaseDump = {
  id: string
  status: DatabaseDumpStatus
  requestedAt: string
  startedAt: string | null
  completedAt: string | null
  expiresAt: string
  sizeBytes: number | null
  errorMessage: string | null
  downloadUrl: string | null
  source: DumpSource
}

export type DatabaseRestoreStatus =
  'SAFETY_DUMP' | 'STOPPING' | 'RESTORING' | 'STARTING' | 'SUCCEEDED' | 'FAILED'

/** A restore of a dump into its environment, advanced server-side step by step. */
export type DatabaseRestore = {
  id: string
  dumpId: string
  /** PRE_RESTORE dump of the data that was replaced. */
  safetyDumpId: string
  status: DatabaseRestoreStatus
  errorMessage: string | null
  requestedAt: string
  completedAt: string | null
}
