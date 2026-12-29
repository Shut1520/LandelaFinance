import { afterEach, expect, it, vi } from 'vitest'
import { appliquerTheme, lirePreference, memoriserPreference } from './preference'

afterEach(() => vi.unstubAllGlobals())

it('mémorise le choix puis rétablit le système', () => {
  const valeurs = new Map()
  vi.stubGlobal('localStorage', {
    getItem: key => valeurs.get(key),
    setItem: (key, value) => valeurs.set(key, value),
    removeItem: key => valeurs.delete(key),
  })
  for (const choix of ['dark', 'light', 'system']) {
    memoriserPreference(choix)
    expect(lirePreference()).toBe(choix)
  }
})

it('tolère un stockage bloqué', () => {
  vi.stubGlobal('localStorage', undefined)
  memoriserPreference('dark')
  expect(lirePreference()).toBe('system')
})

it('suit le système seulement en mode automatique', () => {
  const media = new EventTarget()
  vi.stubGlobal('matchMedia', () => media)
  const cible = document.createElement('div')
  const arreter = appliquerTheme('system', cible)
  expect(cible.dataset.theme).toBe('light')
  media.matches = true
  media.dispatchEvent(new Event('change'))
  expect(cible.dataset.theme).toBe('dark')
  arreter()
  appliquerTheme('light', cible)
  media.dispatchEvent(new Event('change'))
  expect(cible.dataset.theme).toBe('light')
})
