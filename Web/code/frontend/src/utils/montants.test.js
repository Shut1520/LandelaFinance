import { describe, expect, it } from 'vitest'
import { formaterMontant, formaterTaux, normaliserSaisie } from './montants.js'

const NB = '\u00A0'

describe('formaterMontant', () => {
  it.each([
    ['1500.00', `1${NB}500,00`],
    ['1250.00', `1${NB}250,00`],
    ['3400000', `3${NB}400${NB}000`],
    ['35.00', '35,00'],
    ['0.05', '0,05'],
    ['-612.40', '\u2212612,40'],
  ])('%s -> %s', (texte, attendu) => {
    expect(formaterMontant(texte)).toBe(attendu)
  })

  it('ajoute le signe + sur demande, jamais devant zéro', () => {
    expect(formaterMontant('1187.60', { signe: true })).toBe(`+1${NB}187,60`)
    expect(formaterMontant('0.00', { signe: true })).toBe('0,00')
    expect(formaterMontant('-0.00')).toBe('0,00')
  })

  it('refuse une valeur qui n\u2019est pas un montant texte', () => {
    expect(() => formaterMontant('12,50')).toThrow()
    expect(() => formaterMontant('abc')).toThrow()
  })
})

describe('formaterTaux', () => {
  it('retire les zéros inutiles', () => {
    expect(formaterTaux('2800.0000')).toBe(`2${NB}800`)
    expect(formaterTaux('2750.5000')).toBe(`2${NB}750,5`)
  })
})

describe('normaliserSaisie', () => {
  it.each([
    ['12,50', 2, '12.50'], ['12.5', 2, '12.5'], ['1 500', 0, '1500'], ['12,', 2, '12'], [`1${NB}500,25`, 2, '1500.25'],
  ])('%s (%i déc.) -> %s', (saisie, decimales, attendu) => {
    expect(normaliserSaisie(saisie, decimales)).toBe(attendu)
  })

  it.each([['12,505', 2], ['1,5', 0], ['-3', 2], ['abc', 2], ['', 2]])('refuse %s', (saisie, decimales) => {
    expect(normaliserSaisie(saisie, decimales)).toBeNull()
  })
})
