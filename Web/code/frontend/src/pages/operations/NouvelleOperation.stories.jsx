import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import Bouton from '../../components/Bouton'
import Champ from '../../components/Champ'
import EtatRequete from '../../components/EtatRequete'
import MiseEnPage from '../../layouts/MiseEnPage'
import NouvelleOperation, {
  FormulaireSaisie, GroupeSaisie, RecapitulatifSaisie, RetourEnregistrement,
} from './NouvelleOperation'

const types = ['Dépense', 'Revenu', 'Transfert', 'À qualifier']
const compte = { nom: 'Portefeuille' }
const destination = { nom: 'Compte courant' }

function Exemple({ initial, simulation, mutation, enCours, enregistrer, simuler, initialisation }) {
  const [type, choisir] = useState(initial)
  const [montants, changer] = useState({ [initial]: '20.00' })
  const montant = montants[type] ?? ''
  return (
    <NouvelleOperation type={type} types={types} choisir={choisir}>
      {initialisation ? <EtatRequete requete={{ isPending: true }} chargement="Chargement des comptes…" /> : (
        <FormulaireSaisie titre={type} enCours={enCours}
          onSubmit={e => { e.preventDefault(); enregistrer(type, montant) }}
          resume={<RecapitulatifSaisie compte={compte} devise="USD" montant={montant}
            destination={type === 'Transfert' ? destination : undefined} simulation={simulation} />}
          actions={
            <>
              {type === 'Dépense' && <Bouton variante="secondaire" onClick={simuler}>Simuler</Bouton>}
              <Bouton type="submit" enCours={enCours} disabled={simulation?.data?.suffisant === false}>Enregistrer</Bouton>
            </>
          }>
          <GroupeSaisie titre="Compte et devise">
            <Champ libelle={type === 'Transfert' ? 'Compte source' : 'Compte'} obligatoire>
              <select defaultValue="1"><option value="1">Portefeuille</option></select>
            </Champ>
            <Champ libelle="Devise" obligatoire><select defaultValue="USD"><option value="USD">USD</option></select></Champ>
          </GroupeSaisie>
          <GroupeSaisie titre="Montant">
            <Champ libelle="Montant" obligatoire>
              <input inputMode="decimal" value={montant} onChange={e => changer({ ...montants, [type]: e.target.value })} />
            </Champ>
          </GroupeSaisie>
          <GroupeSaisie titre="Détails">
            <Champ libelle="Description"><input defaultValue="Achats courants" /></Champ>
          </GroupeSaisie>
          {mutation && <RetourEnregistrement mutation={mutation} succes="Dépense enregistrée." confirmerDoublon={() => enregistrer(type, montant)} />}
        </FormulaireSaisie>
      )}
    </NouvelleOperation>
  )
}

const meta = preview.meta({
  component: NouvelleOperation,
  args: { initial: 'Dépense', enregistrer: fn(), simuler: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/operations/nouvelle']}>
      <style>{base}</style>
      <Routes>
        <Route element={<MiseEnPage deconnexion={null} />}>
          <Route path="/operations/nouvelle" element={<Exemple {...args} />} />
        </Route>
      </Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ args: { initial: 'Transfert' }, globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'dark' } })
export const Chargement = meta.story({ args: { initialisation: true } })
export const Enregistrement = meta.story({ args: { enCours: true } })
export const FondsInsuffisants = meta.story({
  args: { simulation: { data: { suffisant: false, solde_apres: { montant: '-10.00', devise: 'USD' } } } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText('Fonds insuffisants.')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Enregistrer', exact: true })).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Simuler' }))
    await expect(args.simuler).toHaveBeenCalledTimes(1)
    await expect(args.enregistrer).not.toHaveBeenCalled()
  },
})
export const DoublonPotentiel = meta.story({
  args: { mutation: { isError: true, error: { code: 'DOUBLON_POTENTIEL' } } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Doublon potentiel')
    await userEvent.click(canvas.getByRole('button', { name: 'C’est légitime, enregistrer quand même' }))
    await expect(args.enregistrer).toHaveBeenCalledTimes(1)
  },
})
export const Erreur = meta.story({
  args: { mutation: { isError: true, error: { message: 'Enregistrement indisponible.' } } },
})
