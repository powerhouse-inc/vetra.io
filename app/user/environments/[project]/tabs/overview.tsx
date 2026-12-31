'use client'

import { useCanEditEnvironment } from '@/modules/cloud/hooks/use-environment-org'
import {
  AudioLines,
  CircleDot,
  ShieldCheck,
  ShieldOff,
  Bot,
  Copy,
  Globe,
  Hammer,
  Server,
  Zap,
  Pencil,
  Check,
  X,
  Loader2,
  FileText,
  Archive,
  Box,
} from 'lucide-react'
import { useCallback, useMemo, useState, useRef, useEffect } from 'react'
import { toast } from 'sonner'

import { PackagesSection } from '@/modules/cloud/components/packages-section'
import { AgentsSection } from '@/modules/cloud/components/agents-section'
import { AddAgentModal } from '@/modules/cloud/components/add-agent-modal'
import { ServiceSizePopover } from '@/modules/cloud/components/service-size-popover'
import { FusionConfigDialog } from '@/modules/cloud/components/fusion-config-dialog'
import { useClintPackages } from '@/modules/cloud/hooks/use-clint-packages'
import { useTenantConfig } from '@/modules/cloud/hooks/use-tenant-config'
import { useClintRuntimeEndpoints } from '@/modules/cloud/hooks/use-clint-runtime-endpoints'
import { partitionPackagesByManifestType } from '@/modules/cloud/lib/module-package-filter'
import { toServiceImageTag } from '@/modules/cloud/registry/channels'
import { useOptimistic } from '@/modules/cloud/hooks/use-optimistic'
import { describeCloudError } from '@/modules/cloud/lib/cloud-error'
import { EnvTopology, ServicesViewToggle } from '@/modules/cloud/components/env-topology'
import { statusTone, type TopologyTone } from '@/modules/cloud/lib/env-topology'
import {
  SERVICE_HEALTH_LABEL,
  serviceHealth,
  type ServiceHealth,
} from '@/modules/cloud/lib/service-health'
import {
  customDomainHosts,
  customDomainServiceHost,
  isPinnedToCustomApex,
  isTypeAtApex,
  resolveGenericHost,
} from '@/modules/cloud/lib/env-host'
import type {
  CloudEnvironment,
  CloudEnvironmentServiceType,
  EnvironmentStatus,
} from '@/modules/cloud/types'
import { Badge } from '@/modules/shared/components/ui/badge'
import { Button } from '@/modules/shared/components/ui/button'
import { Card, CardContent, CardTitle } from '@/modules/shared/components/ui/card'
import { Input } from '@/modules/shared/components/ui/input'
import { Switch } from '@/modules/shared/components/ui/switch'
import { cn } from '@/shared/lib/utils'
import { defaultPackageRegistry } from '@/modules/cloud/switchboard-url'
import { formatDate, formatTimestamp, timeAgo } from '@/modules/shared/lib/time'

// ---------------------------------------------------------------------------
// Helper: StatusDot
// ---------------------------------------------------------------------------

const HEALTH_DOT_CLASS: Record<ServiceHealth, string> = {
  running: 'bg-success',
  starting: 'bg-warning',
  failing: 'bg-destructive',
  'not-running': 'bg-muted-foreground',
}

const STATUS_DOT_CLASS: Record<TopologyTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  info: 'bg-info',
  destructive: 'bg-destructive',
  muted: 'bg-muted-foreground',
}

/** Live pod health when known, else the document's service status. */
function StatusDot({ status, health }: { status: string; health?: ServiceHealth | null }) {
  if (health) {
    const label = SERVICE_HEALTH_LABEL[health]
    return (
      <span
        title={label}
        className={`inline-block h-2 w-2 rounded-full ${HEALTH_DOT_CLASS[health]}`}
      >
        <span className="sr-only">{label}</span>
      </span>
    )
  }
  const colorClass = STATUS_DOT_CLASS[statusTone(status)]

  return <span className={`inline-block h-2 w-2 rounded-full ${colorClass}`} />
}

// ---------------------------------------------------------------------------
// ServiceRow (toggle version with Switch)
// ---------------------------------------------------------------------------

const SERVICE_LABELS: Record<CloudEnvironmentServiceType, string> = {
  CONNECT: 'Powerhouse Connect',
  SWITCHBOARD: 'Powerhouse Switchboard',
  FUSION: 'Powerhouse Fusion',
  CLINT: 'Agent',
  DOCLING: 'Document Conversion',
  PAPERLESS: 'Document Archive',
  SPECKLE: '3D Models',
  LIVEKIT: 'LiveKit',
  LIVEKIT_RECORDING: 'LiveKit Recording',
  STUDIO_WORKER: 'Studio Worker',
}

const SERVICE_ICONS: Record<
  CloudEnvironmentServiceType,
  React.ComponentType<{ className?: string }>
> = {
  CONNECT: Globe,
  SWITCHBOARD: Server,
  FUSION: Zap,
  CLINT: Bot,
  DOCLING: FileText,
  PAPERLESS: Archive,
  SPECKLE: Box,
  LIVEKIT: AudioLines,
  LIVEKIT_RECORDING: CircleDot,
  STUDIO_WORKER: Hammer,
}

/** Label for one custom-domain check (DNS or TLS) — see the Domain card. */
function domainCheckLabel(
  loading: boolean,
  status: { updatedAt: string } | null | undefined,
  value: boolean | null | undefined,
  yes: string,
  no: string,
): string {
  if (loading) return '...'
  if (!status) return 'Unknown'
  if (value === null || value === undefined) return 'Checking…'
  return value ? yes : no
}

function ServiceRow({
  serviceType,
  prefix,
  subdomain,
  customHost,
  customHostPinned,
  customDomainValid,
  isApexService,
  isEnabled: serverIsEnabled,
  serviceStatus,
  health,
  environmentStatus,
  currentVersion,
  selectedRessource,
  canResize,
  onToggle,
  onSetVersion,
  onResize,
  onOpenDetail,
  onConfigure,
  tagsImage,
}: {
  serviceType: CloudEnvironmentServiceType
  prefix: string
  subdomain: string | null
  /** The host this service answers on under the custom domain (see
   *  customDomainServiceHost), or null when there is none. */
  customHost?: string | null
  /** The service is pinned to the bare custom domain: the chart then renders
   *  NO generic host for it, so the custom host is the only address. */
  customHostPinned?: boolean
  /** DNS + TLS for the custom domain were checked and are green. */
  customDomainValid?: boolean
  /** Whether this service owns the generic apex (`<subdomain>.vetra.io`). */
  isApexService?: boolean
  isEnabled: boolean
  serviceStatus: string
  /** Live health from the environment's pods; null falls back to `serviceStatus`. */
  health?: ServiceHealth | null
  environmentStatus: string
  currentVersion: string | null
  selectedRessource: import('@/modules/cloud/types').CloudResourceSize | null
  canResize: boolean
  onToggle: (enabled: boolean) => Promise<void>
  onSetVersion?: (version: string) => Promise<void>
  onResize?: (size: import('@/modules/cloud/types').CloudResourceSize) => Promise<void>
  /** When set, the row shows a "Details" button that opens the per-service
   *  drawer (logs / metrics / activity). Only meaningful while the service is
   *  enabled — disabled services have nothing to observe. */
  onOpenDetail?: () => void
  /** FUSION: opens the app config dialog (image, env, auto-deploy). */
  onConfigure?: () => void
  /** FUSION: the image whose Harbor tags the version picker lists. */
  tagsImage?: string | null
}) {
  const [showVersionPicker, setShowVersionPicker] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [distTags, setDistTags] = useState<Record<string, string>>({})
  const [tagsLoading, setTagsLoading] = useState(false)
  const label = SERVICE_LABELS[serviceType]
  const Icon = SERVICE_ICONS[serviceType]
  // Flattened single-label env host (covered by the *.vetra.io wildcard cert):
  //   apex  -> <subdomain>.vetra.io
  //   other -> <subdomain>-<prefix>.vetra.io
  const defaultUrl = resolveGenericHost(
    subdomain ?? '<subdomain>',
    prefix,
    isApexService ?? false,
    'vetra.io',
  )
  // Custom host once DNS + TLS are verified — or always when pinned to the
  // custom apex, because then there is no generic host to fall back to.
  const customServiceUrl =
    customHost && (customDomainValid === true || customHostPinned) ? customHost : null
  const serviceUrl = customServiceUrl ?? defaultUrl

  const { value: isEnabled, set: toggleEnabled } = useOptimistic(serverIsEnabled, onToggle)

  const commitVersion = useCallback(
    async (next: string | null) => {
      if (next === null || !onSetVersion) return
      await onSetVersion(next)
    },
    [onSetVersion],
  )
  const { value: displayedVersion, set: setVersionOptimistic } = useOptimistic(
    currentVersion,
    commitVersion,
  )

  const handleToggle = async (checked: boolean) => {
    try {
      await toggleEnabled(checked)
      toast.success(`${label} ${checked ? 'enabled' : 'disabled'}`)
    } catch (error) {
      console.error(`Failed to toggle ${label}:`, error)
      toast.error(
        describeCloudError(
          error,
          `Couldn't ${checked ? 'enable' : 'disable'} ${label}. Try again.`,
        ),
      )
    }
  }

  const loadTags = async () => {
    if (tags.length > 0) {
      setShowVersionPicker(!showVersionPicker)
      return
    }
    setShowVersionPicker(true)
    setTagsLoading(true)
    try {
      const imageParam = tagsImage ? `&image=${encodeURIComponent(tagsImage)}` : ''
      const res = await fetch(
        `/api/registry/tags?service=${encodeURIComponent(serviceType)}${imageParam}`,
      )
      if (res.ok) {
        const data = (await res.json()) as {
          tags: string[]
          distTags: Record<string, string>
        }
        setDistTags(data.distTags ?? {})
        setTags(data.tags ?? [])
      }
    } finally {
      setTagsLoading(false)
    }
  }

  const handleSetVersion = async (version: string) => {
    if (!onSetVersion) return
    const versionWithPrefix = toServiceImageTag(version)
    setShowVersionPicker(false) // close immediately; the version flips via useOptimistic
    try {
      await setVersionOptimistic(versionWithPrefix)
      toast.success(`${label} version set to ${versionWithPrefix}`)
    } catch (error) {
      toast.error(describeCloudError(error, `Couldn't change the ${label} version. Try again.`))
    }
  }

  return (
    <div
      className={cn(
        'rounded-lg border p-4 transition-colors',
        isEnabled
          ? 'border-success/30 bg-success/5 dark:border-success/20 dark:bg-success/5'
          : 'border-border/50 bg-muted/30 opacity-70',
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-md',
              isEnabled ? 'bg-success/15 dark:bg-success/20' : 'bg-muted',
            )}
          >
            <Icon
              className={cn(
                'h-5 w-5',
                isEnabled ? 'text-success dark:text-success' : 'text-muted-foreground',
              )}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={cn('text-sm font-medium', !isEnabled && 'text-muted-foreground')}>
                {label}
              </span>
              {isEnabled && <StatusDot status={serviceStatus} health={health} />}
              {!isEnabled && (
                <Badge
                  size="xs"
                  variant="outline"
                  className="text-muted-foreground border-border/50 px-1.5 py-0"
                >
                  OFF
                </Badge>
              )}
            </div>
            {(() => {
              const suffix = serviceType === 'SWITCHBOARD' ? '/graphql' : ''
              const fullUrl = `https://${serviceUrl}${suffix}`
              const copy = async () => {
                try {
                  await navigator.clipboard.writeText(fullUrl)
                  toast.success('URL copied')
                } catch {
                  toast.error('Failed to copy URL')
                }
              }
              return (
                <div className="flex min-w-0 items-center gap-1">
                  {isEnabled && environmentStatus === 'READY' ? (
                    <a
                      href={fullUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 truncate font-mono text-xs underline underline-offset-2"
                    >
                      {fullUrl}
                    </a>
                  ) : (
                    <span className="text-muted-foreground/60 truncate font-mono text-xs">
                      {serviceUrl}
                      {suffix}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void copy()}
                    aria-label={`Copy ${label} URL`}
                    className="text-muted-foreground hover:text-foreground h-5 w-5 shrink-0 p-0"
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
              )
            })()}
          </div>
        </div>
        {/* Reserve the action-slot width unconditionally so toggling Enabled
            doesn't shift the row. Buttons that only make sense while enabled
            are still gated, but their place is held. On phones the controls
            drop onto their own line under the name so none is cut off. */}
        <div className="flex flex-wrap items-center gap-2 sm:min-w-44 sm:shrink-0 sm:justify-end">
          {onConfigure && (
            <Button
              variant="outline"
              size="sm"
              onClick={onConfigure}
              aria-label={`Configure ${label}`}
              className={cn(!isEnabled && 'pointer-events-none invisible')}
              tabIndex={isEnabled ? undefined : -1}
            >
              Configure
            </Button>
          )}
          {onOpenDetail && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenDetail}
              aria-label={`View ${label} details`}
              className={cn(!isEnabled && 'pointer-events-none invisible')}
              tabIndex={isEnabled ? undefined : -1}
            >
              Details
            </Button>
          )}
          {onResize && (
            <span className={cn(!isEnabled && 'pointer-events-none invisible')}>
              <ServiceSizePopover
                serviceType={serviceType}
                prefix={prefix}
                currentSize={selectedRessource}
                canEdit={canResize}
                onSave={onResize}
              />
            </span>
          )}
          <Switch
            checked={isEnabled}
            onCheckedChange={(checked) => void handleToggle(checked)}
            aria-label={`Toggle ${label}`}
            className="data-[state=checked]:bg-success ml-auto sm:ml-0"
          />
        </div>
      </div>

      {/* Version row. The image / npm package name aren't shown — they're
          a function of serviceType, not interesting per row. */}
      {isEnabled && (
        <div className="border-success/10 mt-3 space-y-2 border-t pt-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">
              <span className="font-medium">Version:</span>{' '}
              {displayedVersion ? (
                <span className="font-mono">{displayedVersion}</span>
              ) : (
                <span title="No version pinned: this service runs the platform default image, which Vetra keeps up to date.">
                  platform default
                </span>
              )}
            </span>
          </div>
          {onSetVersion && (
            <div>
              <button
                onClick={() => void loadTags()}
                className="text-primary hover:text-primary/80 text-xs font-medium hover:underline"
              >
                {showVersionPicker ? 'Hide versions' : 'Change version'}
              </button>
              {showVersionPicker && (
                <div className="mt-2 space-y-2">
                  {/* Dist tags as quick picks */}
                  {Object.keys(distTags).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(distTags).map(([tag, version]) => (
                        <button
                          key={tag}
                          onClick={() => void handleSetVersion(version)}
                          className={cn(
                            'hover:border-primary hover:bg-primary/5 flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors',
                            version === displayedVersion && 'border-primary bg-primary/5',
                          )}
                        >
                          <span className="font-semibold">{tag}</span>
                          <span className="text-muted-foreground font-mono">{version}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {/* Full version list */}
                  <div className="bg-card max-h-48 overflow-y-auto rounded-md border">
                    {tagsLoading ? (
                      <div className="flex items-center justify-center p-4">
                        <Loader2 className="text-muted-foreground size-4 animate-spin" />
                      </div>
                    ) : tags.length === 0 ? (
                      <p className="text-muted-foreground p-4 text-center text-xs">
                        No versions available.
                      </p>
                    ) : (
                      tags.map((tag) => {
                        const tagLabel = Object.entries(distTags).find(([, v]) => v === tag)?.[0]
                        return (
                          <button
                            key={tag}
                            onClick={() => void handleSetVersion(tag)}
                            className={cn(
                              'hover:bg-accent flex w-full items-center justify-between px-3 py-1.5 text-left text-xs transition-colors',
                              tag === displayedVersion && 'bg-primary/5',
                            )}
                          >
                            <span className="font-mono">{tag}</span>
                            <div className="flex items-center gap-1">
                              {tagLabel && (
                                <Badge size="xs" variant="secondary">
                                  {tagLabel}
                                </Badge>
                              )}
                              {tag === displayedVersion && (
                                <Badge size="xs" variant="default">
                                  current
                                </Badge>
                              )}
                            </div>
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// InlineEditableTitle
// ---------------------------------------------------------------------------

export function InlineEditableTitle({
  value,
  onSave,
  readOnly = false,
}: {
  value: string
  onSave: (name: string) => Promise<void>
  /** Hide the edit affordance (viewer cannot change this env). */
  readOnly?: boolean
}) {
  const { value: displayValue, set: commitValue } = useOptimistic(value, onSave)
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)
  const editorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const handleSave = async () => {
    const trimmed = editValue.trim()
    if (!trimmed || trimmed === displayValue) {
      setEditValue(displayValue)
      setIsEditing(false)
      return
    }
    setIsEditing(false) // close immediately; the title flips via useOptimistic
    try {
      await commitValue(trimmed)
      toast.success('Name updated')
    } catch (error) {
      console.error('Failed to update name:', error)
      toast.error(describeCloudError(error, "Couldn't rename the environment. Try again."))
    }
  }

  const handleCancel = () => {
    setEditValue(displayValue)
    setIsEditing(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') void handleSave()
    if (e.key === 'Escape') handleCancel()
  }

  // Clicking outside saves. Moving focus to the save/cancel buttons must not:
  // the blur would otherwise save before the cancel click lands.
  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const next = e.relatedTarget
    if (next instanceof Node && editorRef.current?.contains(next)) return
    void handleSave()
  }

  // Keep focus in the input on pointer press so the blur never fires first
  // (Safari does not focus buttons on click, so relatedTarget alone is not enough).
  const keepFocus = (e: React.MouseEvent) => e.preventDefault()

  if (isEditing) {
    return (
      <div ref={editorRef} className="flex items-center gap-2">
        <Input
          ref={inputRef}
          aria-label="Environment name"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className="h-10 text-3xl font-bold tracking-tight"
        />
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          aria-label="Save name"
          onMouseDown={keepFocus}
          onClick={() => void handleSave()}
        >
          <Check className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          aria-label="Cancel renaming"
          onMouseDown={keepFocus}
          onClick={handleCancel}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <h1 className="min-w-0 text-3xl font-bold tracking-[-0.03em] break-words">{displayValue}</h1>
      {!readOnly && (
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground h-8 w-8 p-0"
          aria-label="Rename environment"
          onClick={() => {
            setEditValue(displayValue)
            setIsEditing(true)
          }}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// OverviewTab props + component
// ---------------------------------------------------------------------------

type OverviewTabProps = {
  subdomain: string | null
  tenantId: string | null
  environment: CloudEnvironment
  /**
   * Observability status for the environment. Passed in from the parent so
   * the Overview tab and the page-level StatusBadge share a single polling
   * subscription instead of firing the same query twice every 15s.
   */
  status: EnvironmentStatus | null
  /** Pods in the env namespace, shared from the same observability subscription as `status`. */
  pods?: readonly import('@/modules/cloud/types').Pod[]
  statusLoading: boolean
  enableService: (
    type: CloudEnvironmentServiceType,
    prefix: string,
    clintConfig?: import('@/modules/cloud/types').CloudServiceClintConfig,
  ) => Promise<void>
  disableService: (type: CloudEnvironmentServiceType, prefix?: string) => Promise<void>
  setServiceConfig?: (
    prefix: string,
    config: import('@/modules/cloud/types').CloudServiceClintConfig,
  ) => Promise<void>
  setServiceSize?: (
    prefix: string,
    size: import('@/modules/cloud/types').CloudResourceSize,
  ) => Promise<void>
  addPackage: (name: string, version?: string) => Promise<void>
  removePackage: (name: string) => Promise<void>
  setServiceVersion?: (type: CloudEnvironmentServiceType, version: string) => Promise<void>
  setFusionConfig?: (config: import('@/modules/cloud/types').CloudFusionConfig) => Promise<void>
  setPackageVersion?: (packageName: string, version: string) => Promise<void>
  initialAddPackage?: string | null
  initialAddVersion?: string | null
  /**
   * Open the per-service detail drawer (logs / metrics / activity). The
   * page owns drawer state via `useDetailDrawer`; OverviewTab just plumbs the
   * callback into ServiceRow.
   */
  onOpenServiceDetail?: (kind: 'connect' | 'switchboard' | 'fusion') => void
  /**
   * Open the per-agent detail drawer for the agent with the given prefix.
   * Same plumbing as `onOpenServiceDetail`.
   */
  onOpenAgentDetail?: (prefix: string) => void
  /** Add-ons panel, rendered below the Services card. */
  addons?: React.ReactNode
}

export function OverviewTab({
  subdomain,
  tenantId,
  environment,
  status,
  pods,
  statusLoading,
  enableService,
  disableService,
  setServiceConfig,
  setServiceSize,
  addPackage,
  removePackage,
  setServiceVersion,
  setFusionConfig,
  setPackageVersion,
  initialAddPackage,
  initialAddVersion,
  onOpenServiceDetail,
  onOpenAgentDetail,
  addons,
}: OverviewTabProps) {
  // Edit controls need the signer and, on an org env, operator access (R6).
  const canEdit = useCanEditEnvironment(environment.id, environment.state.ownerOrgId)
  const [addAgentOpen, setAddAgentOpen] = useState(false)
  const [fusionConfigOpen, setFusionConfigOpen] = useState(false)
  const [servicesView, setServicesView] = useState<'list' | 'map'>('list')
  const { setSecret: setTenantSecret } = useTenantConfig(tenantId)

  const state = environment.state
  const { clintPackages, isLoading: manifestsLoading } = useClintPackages({
    registry: state.defaultPackageRegistry ?? null,
    packages: state.packages,
  })
  const clintManifestsByName = useMemo(
    () => Object.fromEntries(clintPackages.map((p) => [p.package.name, p.manifest])),
    [clintPackages],
  )
  const { modules: modulePackages } = useMemo(
    () => partitionPackagesByManifestType(state.packages, clintManifestsByName),
    [state.packages, clintManifestsByName],
  )
  const { byPrefix: clintRuntimeEndpointsByPrefix } = useClintRuntimeEndpoints(
    subdomain,
    environment.id,
  )

  const defaultPrefixes: Record<CloudEnvironmentServiceType, string> = {
    CONNECT: 'connect',
    SWITCHBOARD: 'switchboard',
    FUSION: 'fusion',
    CLINT: 'agent',
    DOCLING: 'docling',
    PAPERLESS: 'paperless',
    SPECKLE: 'speckle',
    LIVEKIT: 'voice',
    LIVEKIT_RECORDING: 'voice-recording',
    STUDIO_WORKER: 'studio-worker',
  }

  const getServiceEnabled = (type: CloudEnvironmentServiceType) =>
    state.services.find((s) => s.type === type)

  const hasCustomDomain = state.customDomain?.enabled ?? false
  const activeCustomDomain = hasCustomDomain ? (state.customDomain?.domain ?? null) : null
  // The hosts the backend actually renders under the custom domain (and checks).
  const servedCustomHosts = customDomainHosts(state.services, state.apexService, activeCustomDomain)

  return (
    <div className="space-y-6">
      {/* a. Domain status — only when a custom domain is configured.
          ArgoCD sync + config drift previously lived here as two more cards;
          they're now folded into the Recent Activity panel header below. */}
      {hasCustomDomain && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Globe className="text-muted-foreground h-4 w-4" />
              <span className="text-sm font-medium">Domain</span>
            </div>
            <div className="mt-2 space-y-1">
              {/* Three states per check: null = the watcher has not produced a
                  verdict yet (e.g. right after a deploy), true/false = checked.
                  No status row at all is "Unknown", never "No"/"Invalid". */}
              <p className="text-muted-foreground text-xs">
                Resolves:{' '}
                <span className="text-foreground font-medium">
                  {domainCheckLabel(statusLoading, status, status?.domainResolves, 'Yes', 'No')}
                </span>
              </p>
              <p className="text-muted-foreground flex items-center gap-1 text-xs">
                TLS:{' '}
                {statusLoading || !status || status.tlsCertValid === null ? (
                  <Loader2 className="text-muted-foreground h-3 w-3 animate-spin" />
                ) : status.tlsCertValid ? (
                  <ShieldCheck className="text-success h-3 w-3" />
                ) : (
                  <ShieldOff className="text-destructive h-3 w-3" />
                )}
                <span className="text-foreground font-medium">
                  {domainCheckLabel(
                    statusLoading,
                    status,
                    status?.tlsCertValid,
                    'Valid',
                    'Invalid',
                  )}
                </span>
              </p>
              {status?.tlsCertExpiresAt && (
                <p className="text-muted-foreground text-xs">
                  Expires: {formatDate(status.tlsCertExpiresAt)}
                </p>
              )}
              {servedCustomHosts.length > 0 && (
                <p className="text-muted-foreground text-xs">
                  Hosts:{' '}
                  <span className="text-foreground font-mono">{servedCustomHosts.join(', ')}</span>
                </p>
              )}
              {status?.updatedAt && (
                <p
                  className="text-muted-foreground/70 text-xs"
                  title={formatTimestamp(status.updatedAt)}
                >
                  Checked {timeAgo(status.updatedAt)}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* b. Services — runtime hosts. Each enabled service can be opened in
          a per-service drawer (Logs / Metrics / Activity). */}
      <Card>
        {/* Plain flex header: CardHeader's two-row grid plus both paddings left
            an empty band above the first service row. */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-6 pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Server className="h-4 w-4" />
            Services
          </CardTitle>
          <ServicesViewToggle value={servicesView} onChange={setServicesView} />
        </div>
        <CardContent className="pt-0">
          {servicesView === 'map' ? (
            // Agent (clint-project) packages run in their own pods, so the
            // map shows the same module list as the Packages card.
            <EnvTopology
              services={state.services}
              packages={modulePackages}
              onOpenServiceDetail={onOpenServiceDetail}
              onOpenAgentDetail={onOpenAgentDetail}
            />
          ) : (
            <div className="space-y-3">
              {(['CONNECT', 'SWITCHBOARD', 'FUSION'] as const).map((type) => {
                const service = getServiceEnabled(type)
                return (
                  <ServiceRow
                    key={type}
                    serviceType={type}
                    prefix={service?.prefix ?? defaultPrefixes[type]}
                    subdomain={subdomain}
                    customHost={customDomainServiceHost(
                      state.services,
                      state.apexService,
                      activeCustomDomain,
                      type,
                    )}
                    customHostPinned={isPinnedToCustomApex(
                      state.services,
                      state.apexService,
                      activeCustomDomain,
                      type,
                    )}
                    customDomainValid={
                      status?.domainResolves === true && status?.tlsCertValid === true
                    }
                    isApexService={isTypeAtApex(state.services, state.apexService, type)}
                    isEnabled={service?.enabled ?? false}
                    onConfigure={
                      type === 'FUSION' && setFusionConfig
                        ? () => setFusionConfigOpen(true)
                        : undefined
                    }
                    tagsImage={type === 'FUSION' ? (state.fusion?.image ?? null) : undefined}
                    serviceStatus={service?.status ?? 'PROVISIONING'}
                    health={serviceHealth(pods, type)}
                    environmentStatus={state.status}
                    currentVersion={service?.version ?? null}
                    selectedRessource={service?.selectedRessource ?? null}
                    canResize={canEdit}
                    onToggle={(enabled) =>
                      enabled
                        ? enableService(type, service?.prefix ?? defaultPrefixes[type])
                        : disableService(type)
                    }
                    onSetVersion={
                      setServiceVersion ? (version) => setServiceVersion(type, version) : undefined
                    }
                    onResize={
                      setServiceSize && service
                        ? (size) => setServiceSize(service.prefix, size)
                        : undefined
                    }
                    onOpenDetail={
                      onOpenServiceDetail && service?.enabled
                        ? () =>
                            onOpenServiceDetail(
                              type.toLowerCase() as 'connect' | 'switchboard' | 'fusion',
                            )
                        : undefined
                    }
                  />
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Packages. Modules load into Switchboard's reactor; UI apps live in
          Connect. Each row expands inline to surface that package's declared
          env vars and secrets. */}
      <Card>
        <CardContent className="pt-6">
          <PackagesSection
            tenantId={tenantId}
            registryUrl={state.defaultPackageRegistry ?? defaultPackageRegistry()}
            installedPackages={state.packages}
            modulePackages={modulePackages}
            onAddPackage={addPackage}
            onRemovePackage={removePackage}
            onSetPackageVersion={setPackageVersion}
            initialAddPackage={initialAddPackage}
            initialAddVersion={initialAddVersion}
          />
        </CardContent>
      </Card>

      {addons && (
        <Card>
          <CardContent className="pt-6">{addons}</CardContent>
        </Card>
      )}

      {/* c.5 Agents (CLINT services) */}
      <Card>
        <CardContent className="pt-6">
          <AgentsSection
            services={state.services}
            env={environment ?? null}
            canEdit={canEdit}
            tenantId={tenantId}
            onAddAgent={() => setAddAgentOpen(true)}
            manifests={clintManifestsByName}
            manifestsLoading={manifestsLoading}
            runtimeEndpointsByPrefix={clintRuntimeEndpointsByPrefix}
            pods={pods}
            onOpenDetail={onOpenAgentDetail}
            onSaveConfig={
              setServiceConfig
                ? async (prefix, config) => {
                    await setServiceConfig(prefix, config)
                    toast.success('Agent updated')
                  }
                : undefined
            }
            onDisable={async (prefix) => {
              const svc = state.services.find((s) => s.prefix === prefix)
              if (!svc) return
              await disableService(svc.type, prefix)
              toast.success('Agent removed')
            }}
          />
        </CardContent>
      </Card>
      {setFusionConfig && (
        <FusionConfigDialog
          open={fusionConfigOpen}
          onOpenChange={setFusionConfigOpen}
          config={state.fusion ?? null}
          onSubmit={async (config, secrets) => {
            if (secrets.length > 0) {
              if (!tenantId) {
                throw new Error('Cannot store secrets: the environment is not provisioned yet.')
              }
              for (const sec of secrets) await setTenantSecret(sec.name, sec.value)
            }
            await setFusionConfig(config)
            toast.success('Fusion app updated')
          }}
        />
      )}
      {canEdit && (
        <AddAgentModal
          open={addAgentOpen}
          onOpenChange={setAddAgentOpen}
          env={environment}
          registryUrl={state.defaultPackageRegistry ?? defaultPackageRegistry()}
          tenantId={tenantId}
          installedPackages={state.packages}
          onSubmit={async ({ packageName, version, prefix, clintConfig }) => {
            await addPackage(packageName, version)
            await enableService('CLINT', prefix, clintConfig)
            toast.success('Agent installed')
          }}
        />
      )}
    </div>
  )
}
