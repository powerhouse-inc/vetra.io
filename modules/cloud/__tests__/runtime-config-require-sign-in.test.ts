import { describe, expect, it } from 'vitest'
import { DEFAULT_CONNECT_CONFIG } from '@/modules/cloud/runtime-config/defaults'
import {
  connectRuntimeConfigJsonSchema,
  connectRuntimeConfigSchema,
} from '@/modules/cloud/runtime-config/schema'

/*
  connect.app.requireSignIn: Connect shows its sign-in gate on every page while
  nobody is signed in (powerhouse-inc/powerhouse#3525). The runtime-config form
  and its JSON view both validate against these schemas, which reject unknown
  keys, so the setting has to be named in each.
*/
describe('connect.app.requireSignIn in the runtime config', () => {
  it('the form schema takes it as a boolean and nothing else', () => {
    expect(
      connectRuntimeConfigSchema.safeParse({ app: { requireSignIn: true } }).success,
    ).toBe(true)
    expect(
      connectRuntimeConfigSchema.safeParse({ app: { requireSignIn: 'yes' } }).success,
    ).toBe(false)
  })

  it('the JSON view knows it as a boolean', () => {
    const app = connectRuntimeConfigJsonSchema.properties.app as {
      properties: Record<string, { type: string }>
    }
    expect(app.properties.requireSignIn).toEqual({ type: 'boolean' })
  })

  it('is off unless an environment turns it on', () => {
    expect(DEFAULT_CONNECT_CONFIG.app.requireSignIn).toBe(false)
  })
})
