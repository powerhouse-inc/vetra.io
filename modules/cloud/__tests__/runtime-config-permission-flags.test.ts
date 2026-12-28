import { describe, expect, it } from 'vitest'
import { buildFormValues, pruneToOverrides } from '@/modules/cloud/components/runtime-config-form'
import {
  connectRuntimeConfigJsonSchema,
  connectRuntimeConfigSchema,
} from '@/modules/cloud/runtime-config/schema'

const featureFlags = {
  documentDecisions: true,
  authEnforcement: true,
  authGroups: true,
  authConditions: true,
}

/*
  connect.reactor.featureFlags: the reactor's permission checks, which have to be
  the same in Connect and on the Switchboard. Set in the JSON view.
*/
describe('connect.reactor.featureFlags in the runtime config', () => {
  it('is taken as booleans, and nothing misspelt', () => {
    const parse = (flags: unknown) =>
      connectRuntimeConfigSchema.safeParse({ reactor: { featureFlags: flags } }).success
    expect(parse(featureFlags)).toBe(true)
    expect(parse({ authEnforcement: 'true' })).toBe(false)
    expect(parse({ authEnforcment: true })).toBe(false)
  })

  it('is known to the JSON view', () => {
    const { properties } = connectRuntimeConfigJsonSchema.properties.reactor.properties.featureFlags
    expect(Object.keys(properties)).toEqual(Object.keys(featureFlags))
  })

  it('survives an edit in the form, which has no field for it', () => {
    const values = buildFormValues({ reactor: { featureFlags } })
    expect(pruneToOverrides(values)).toEqual({ reactor: { featureFlags } })
    expect(pruneToOverrides(buildFormValues({}))).toEqual({})
  })
})
