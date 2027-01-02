import { afterEach, describe, expect, it, vi } from 'vitest'
import { isPackageName, isVersionOrTag, ownRegistry } from '../own-registry'

afterEach(() => vi.unstubAllEnvs())

describe('ownRegistry', () => {
  it('knows our registries, with or without a slash at the end', () => {
    expect(ownRegistry('https://registry.vetra.io')).toBe('https://registry.vetra.io')
    expect(ownRegistry('https://registry.vetra.io/')).toBe('https://registry.vetra.io')
    expect(ownRegistry('https://registry.dev.vetra.io')).toBe('https://registry.dev.vetra.io')
  })

  it('knows the registry this deployment is set to', () => {
    expect(ownRegistry('http://localhost:8080')).toBeNull()
    vi.stubEnv('NEXT_PUBLIC_REGISTRY_URL', 'http://localhost:8080')
    expect(ownRegistry('http://localhost:8080/')).toBe('http://localhost:8080')
  })

  it.each([
    null,
    '',
    'registry.vetra.io',
    'https://registry.npmjs.org',
    'http://registry.vetra.io',
    'https://registry.vetra.io:8443',
    'https://registry.vetra.io.example.com',
    'https://registry.vetra.io@example.com',
    'http://169.254.169.254/',
    'http://localhost:3000',
    'file:///etc/passwd',
  ])('refuses %s', (value) => {
    expect(ownRegistry(value)).toBeNull()
  })

  it('keeps nothing but the host of what it was given', () => {
    expect(ownRegistry('https://a:b@registry.vetra.io/x/../y?z=1#q')).toBe(
      'https://registry.vetra.io',
    )
  })
})

describe('isPackageName', () => {
  it.each([
    'document-model',
    '@powerhousedao/vetra-cloud-package',
    '@froid1911/power-chat',
    'a.b_c~d',
  ])('takes %s', (name) => expect(isPackageName(name)).toBe(true))
  it.each([
    null,
    '',
    '/example.com/x',
    '//example.com',
    '../x',
    'a/b',
    '@a/b/c',
    'a?b',
    'a#b',
    'a b',
    '@a',
    'a%2fb',
    '..',
  ])('refuses %s', (name) => expect(isPackageName(name)).toBe(false))
})

describe('isVersionOrTag', () => {
  it.each(['1.2.3', '6.4.0-next.19-studio.8', 'latest', '1.0.0+build'])('takes %s', (v) =>
    expect(isVersionOrTag(v)).toBe(true),
  )
  it.each(['', '../x', '1/2', '1?x', '1#x', '..'])('refuses %s', (v) =>
    expect(isVersionOrTag(v)).toBe(false),
  )
})
