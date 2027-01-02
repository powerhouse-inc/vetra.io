import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  buildFormValues,
  pruneToOverrides,
  RuntimeConfigForm,
} from '@/modules/cloud/components/runtime-config-form'
import { validateJsonString } from '@/modules/cloud/components/runtime-config-json-editor'
import { switchboardHosts } from '@/modules/cloud/lib/env-host'
import {
  isClientMode,
  withClientMode,
  withDriveServed,
  withoutClientMode,
} from '@/modules/cloud/runtime-config/client-mode'
import { connectRuntimeConfigSchema } from '@/modules/cloud/runtime-config/schema'
import type { PHConnectRuntimeConfig } from '@/modules/cloud/runtime-config/types'

const HOST = 'switchboard.workos.vetra.io'
const HOSTS = ['light-colt-switchboard.vetra.io', HOST]
const urlOf = (slug: string) => `https://${HOST}/d/${slug}`
const served = { backend: 'switchboard', sync: false }

/** As an environment has it today. */
const before: PHConnectRuntimeConfig = {
  branding: { appName: 'WorkOS' },
  drives: {
    defaultDrives: [
      { url: 'https://elsewhere.example/d/docs', name: 'Docs' },
      { url: urlOf('calendar'), name: 'Calendar', icon: null },
      { url: urlOf('powerhouse-knowledge') },
    ],
  },
}
const after: PHConnectRuntimeConfig = {
  branding: { appName: 'WorkOS' },
  instance: {
    reactorClient: 'router',
    remoteBackends: [{ name: 'switchboard', url: urlOf('calendar') }],
  },
  drives: {
    defaultDrives: [
      { url: 'https://elsewhere.example/d/docs', name: 'Docs' },
      { url: urlOf('calendar'), name: 'Calendar', icon: null, ...served },
      { url: urlOf('powerhouse-knowledge'), ...served },
    ],
  },
}

/*
  Connect's client mode (@powerhousedao/reactor-router): shared drives are read
  and written on their Switchboard, and the browser keeps no copy of them.
*/
describe("the switch for Connect's client mode", () => {
  it('fills in all four settings, for the drives on the own Switchboard alone', () => {
    expect(withClientMode(before, HOSTS)).toEqual(after)
    expect(connectRuntimeConfigSchema.safeParse(after).success).toBe(true)
    expect(validateJsonString(JSON.stringify(after)).ok).toBe(true)
  })

  it('leaves exactly what was there when it is switched off again', () => {
    expect(withoutClientMode(after)).toEqual(before)
    const instance = { namespace: 'a', ...after.instance }
    expect(withoutClientMode({ ...after, instance }).instance).toEqual({ namespace: 'a' })
  })

  it("needs a drive on the environment's own Switchboard", () => {
    expect(withClientMode({}, HOSTS)).toBeNull()
    expect(withClientMode(before, ['other.vetra.io'])).toBeNull()
    expect(withClientMode({ drives: { defaultDrives: [{ url: 'no address' }] } }, [''])).toBeNull()
  })

  it('goes on with a Switchboard that is named already, and takes no name twice', () => {
    const own = { name: 'workos', url: urlOf('billing'), realtime: false }
    const named = withClientMode({ ...before, instance: { remoteBackends: [own] } }, HOSTS)!
    expect(named.instance?.remoteBackends).toEqual([own])
    expect(named.drives?.defaultDrives?.at(1)?.backend).toBe('workos')
    const other = { name: 'switchboard', url: 'https://elsewhere.example/d/docs' }
    const both = withClientMode({ ...before, instance: { remoteBackends: [other] } }, HOSTS)!
    expect(both.instance?.remoteBackends?.map(({ name }) => name)).toEqual([
      'switchboard',
      'switchboard-2',
    ])
  })

  it('gives a drive that is added later the same', () => {
    const more = [...after.drives!.defaultDrives!, { url: urlOf('billing') }]
    const config = { ...after, drives: { defaultDrives: more } }
    expect(withDriveServed(config, HOSTS, 3).drives?.defaultDrives?.at(3)).toEqual({
      url: urlOf('billing'),
      ...served,
    })
    expect(withDriveServed(config, HOSTS, 0)).toBe(config)
    expect(withDriveServed(before, HOSTS, 1)).toBe(before)
  })

  it('is in the form, and the other tab shows what it did', () => {
    let now: PHConnectRuntimeConfig = before
    function Drawer() {
      const [overrides, setOverrides] = useState(before)
      now = overrides
      return (
        <RuntimeConfigForm overrides={overrides} onChange={setOverrides} switchboardHosts={HOSTS} />
      )
    }
    render(<Drawer />)
    const name = /Read shared drives from the Switchboard/
    fireEvent.click(screen.getByRole('switch', { name }))
    expect(now).toEqual(after)
    expect(isClientMode(now)).toBe(true)
    // Something else is changed in the form: all of it stays.
    fireEvent.change(screen.getByLabelText('Drive 1 name'), { target: { value: 'Docs 2' } })
    expect(now.instance).toEqual(after.instance)
    expect(now.drives?.defaultDrives?.at(1)).toMatchObject(served)
    fireEvent.click(screen.getByRole('switch', { name }))
    expect(now.instance).toBeUndefined()
    expect(JSON.stringify(now)).not.toMatch(/backend|sync/)
  })

  it("can't be pressed without such a drive, and says why", () => {
    render(<RuntimeConfigForm overrides={{}} onChange={() => {}} switchboardHosts={HOSTS} />)
    const button = screen.getByRole('switch', { name: /Read shared drives/ })
    expect(button).toHaveProperty('disabled', true)
    expect(screen.getByText(/Add a default drive on this environment's own/)).toBeTruthy()
  })
})
afterEach(cleanup)

describe('the JSON tab', () => {
  const ticket = {
    instance: {
      namespace: null,
      reactorWorker: false,
      reactorClient: 'router',
      remoteBackends: [{ name: 'workos', url: urlOf('calendar') }],
    },
    drives: {
      defaultDrives: [{ url: urlOf('calendar'), backend: 'workos', sync: false }],
    },
  }
  const whyNot = (config: unknown) => {
    const result = validateJsonString(JSON.stringify(config))
    return result.ok ? null : result.issues.map(({ path, message }) => `${path}: ${message}`).join()
  }

  it('takes the single fields, also through the form and back', () => {
    expect(whyNot(ticket)).toBeNull()
    expect(pruneToOverrides(buildFormValues(ticket as PHConnectRuntimeConfig))).toEqual(ticket)
  })

  it('refuses what would keep Connect from opening, or still make a copy', () => {
    const { instance } = ticket
    const withDrive = (drive: object) => ({ instance, drives: { defaultDrives: [drive] } })
    expect(whyNot(withDrive({ url: 'x', backend: 'other' }))).toMatch(/there is no "other"/)
    expect(whyNot(withDrive({ url: 'x', sync: false }))).toMatch(/needs a backend/)
    expect(whyNot({ instance: { reactorClient: 'router' } })).toMatch(/needs at least one/)
    expect(whyNot({ instance: { ...instance, router: { newDrives: 'workos' } } })).toMatch(
      /unknown property: router/,
    )
    expect(
      connectRuntimeConfigSchema.safeParse({ instance: { reactorClient: 'router' } }).success,
    ).toBe(false)
  })

  it('an environment without any of it stays as it is', () => {
    expect(pruneToOverrides(buildFormValues(before))).toEqual(before)
    expect(pruneToOverrides(buildFormValues({}))).toEqual({})
  })
})

it("knows every host of the environment's own Switchboard", () => {
  const services = [
    { type: 'CONNECT', enabled: true, prefix: 'connect' },
    { type: 'SWITCHBOARD', enabled: true, prefix: 'switchboard' },
  ]
  const env = { services, subdomain: 'light-colt', baseDomain: 'vetra.io' }
  expect(
    switchboardHosts({ ...env, apexService: 'CONNECT', customDomain: 'workos.vetra.io' }),
  ).toEqual(HOSTS)
  expect(switchboardHosts({ ...env, apexService: null, customDomain: null })).toEqual([
    'light-colt-switchboard.vetra.io',
  ])
  expect(switchboardHosts({ ...env, services: [], apexService: null, customDomain: null })).toEqual(
    [],
  )
})
