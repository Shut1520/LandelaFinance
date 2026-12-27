// Chargé avant les styles et React, depuis la même origine que l’application.
(() => {
  let choix
  try {
    choix = localStorage.getItem('landelafinance.theme')
  } catch {
    // La préférence du système s’applique si le stockage est indisponible.
  }

  const sombre = window.matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.dataset.theme =
    choix === 'light' || choix === 'dark' ? choix : sombre ? 'dark' : 'light'
})()
