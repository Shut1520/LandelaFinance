import { useState } from 'react'
import { expect } from 'storybook/test'
import preview from '../../.storybook/preview'
import Champ from './Champ'
import Bouton from './Bouton'
import './champ-stories.css'

const meta = preview.meta({
  component: Champ,
  decorators: [(Story) => <div className="lf-champs-demo"><Story /></div>],
  args: { libelle: 'Libellé', children: <input placeholder="Ex. Transport" /> },
})

export const Texte = meta.story({
  args: { obligatoire: true, aide: 'Visible dans l’historique.' },
  play: async ({ canvas, userEvent }) => {
    const champ = canvas.getByRole('textbox', { name: 'Libellé' })
    await userEvent.click(canvas.getByText('Libellé'))
    await expect(champ).toHaveFocus()
    await expect(champ).toBeRequired()
    await expect(champ).toHaveAccessibleDescription('Visible dans l’historique.')
    await userEvent.type(champ, 'Transport')
    await expect(champ).toHaveValue('Transport')
  },
})
export const Erreur = meta.story({
  args: { erreur: 'Saisis un libellé.', obligatoire: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toBeInvalid()
    await expect(canvas.getByRole('alert')).toHaveTextContent('Saisis un libellé.')
  },
})
export const Selection = meta.story({
  name: 'Sélection',
  args: { libelle: 'Devise', children: <select><option>USD</option><option>CDF</option></select> },
  play: async ({ canvas, userEvent }) => {
    const liste = canvas.getByRole('combobox', { name: 'Devise' })
    await userEvent.selectOptions(liste, 'CDF')
    await expect(liste).toHaveValue('CDF')
  },
})
export const DateOperation = meta.story({
  name: 'Date de l’opération',
  args: { libelle: 'Date', children: <input type="date" defaultValue="2026-06-18" /> },
})
export const Note = meta.story({
  args: { libelle: 'Note', children: <textarea rows={3} /> },
})
export const LectureSeule = meta.story({
  args: { libelle: 'Référence', children: <input readOnly value="OP-0042" /> },
})
export const Desactive = meta.story({
  name: 'Désactivé',
  args: { children: <input disabled value="Transport" /> },
})

function Formulaire() {
  const [erreur, signaler] = useState('')
  const [resultat, afficher] = useState('')
  function soumettre(event) {
    event.preventDefault()
    const champ = event.currentTarget.elements.libelle
    const valeur = champ.value.trim()
    signaler(valeur ? '' : 'Saisis un libellé.')
    afficher(valeur)
    if (!valeur) champ.focus()
  }
  return (
    <form onSubmit={soumettre} noValidate onChange={() => afficher('')}>
      <h1>Nouvelle opération</h1>
      <Champ libelle="Libellé" obligatoire aide="Exemple fictif, sans enregistrement." erreur={erreur}>
        <input name="libelle" onChange={() => signaler('')} />
      </Champ>
      <Champ libelle="Devise"><select><option>USD</option><option>CDF</option></select></Champ>
      <Champ libelle="Note"><textarea rows={2} /></Champ>
      <Bouton type="submit">Vérifier</Bouton>
      {resultat && <p role="status">Libellé valide · {resultat}</p>}
    </form>
  )
}

export const FormulaireInteractif = meta.story({
  render: () => <Formulaire />,
  play: async ({ canvas, userEvent }) => {
    const champ = canvas.getByRole('textbox', { name: 'Libellé' })
    await userEvent.click(canvas.getByRole('button', { name: 'Vérifier' }))
    await expect(champ).toHaveFocus()
    await expect(champ).toHaveAccessibleDescription('Saisis un libellé.')
    await userEvent.type(champ, 'Bus{Enter}')
    await expect(canvas.getByRole('status')).toHaveTextContent('Bus')
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
  },
})

export const Comparaison = meta.story({
  render: () => (
    <main className="lf-champs-duo">
      {['light', 'dark'].map(theme => (
        <section data-theme={theme} key={theme}>
          <h2>{theme === 'light' ? 'Clair' : 'Sombre'}</h2>
          <Champ libelle="Libellé" obligatoire aide="Visible dans l’historique."><input defaultValue="Transport" /></Champ>
          <Champ libelle="Devise"><select><option>USD</option><option>CDF</option></select></Champ>
          <Champ libelle="Date" erreur="Indique une date."><input type="date" /></Champ>
          <Champ libelle="Référence"><input readOnly value="OP-0042" /></Champ>
          <Champ libelle="Note"><textarea disabled rows={2} defaultValue="Indisponible" /></Champ>
        </section>
      ))}
    </main>
  ),
})
