const cle = 'landelafinance.theme'

export function lirePreference() {
  try {
    const choix = localStorage.getItem(cle)
    if (choix === 'dark' || choix === 'light') return choix
  } catch {
    // Le navigateur peut bloquer le stockage local.
  }
  return 'system'
}

export function appliquerTheme(choix, cible = document.documentElement) {
  const media = window.matchMedia?.('(prefers-color-scheme: dark)')
  function actualiser() {
    const systeme = media?.matches ? 'dark' : 'light'
    cible.dataset.theme = choix === 'system' ? systeme : choix
  }
  actualiser()
  if (choix === 'system') media?.addEventListener('change', actualiser)
  return () => media?.removeEventListener('change', actualiser)
}

export function memoriserPreference(choix) {
  try {
    if (choix === 'system') localStorage.removeItem(cle)
    else localStorage.setItem(cle, choix)
  } catch {
    // Le choix reste actif en mémoire pour la session.
  }
}
