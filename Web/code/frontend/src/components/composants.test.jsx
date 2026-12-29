import { StrictMode } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Bouton from './Bouton.jsx'
import Champ from './Champ.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import Montant, { MontantOuNull } from './Montant.jsx'
import MontantInput from './MontantInput.jsx'

describe('Bouton', () => {
  it('bloque la soumission pendant l’envoi puis réactive le bouton', async () => {
    const envoyer = vi.fn(e => e.preventDefault())
    const formulaire = enCours => (
      <form onSubmit={envoyer}>
        <Bouton>Annuler</Bouton>
        <Bouton type="submit" enCours={enCours}>Enregistrer</Bouton>
      </form>
    )
    const { rerender } = render(formulaire(true))
    const bouton = screen.getByRole('button', { name: 'Enregistrer' })
    await userEvent.click(bouton)
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(envoyer).not.toHaveBeenCalled()
    rerender(formulaire(false))
    await userEvent.click(bouton)
    expect(envoyer).toHaveBeenCalledTimes(1)
  })
})

describe('MontantInput', () => {
  it('accepte la virgule et transmet un texte API', async () => {
    const onChange = vi.fn()
    render(<MontantInput aria-label="Montant" decimales={2} onChange={onChange} />)
    await userEvent.type(screen.getByLabelText('Montant'), '12,50')
    expect(onChange).toHaveBeenLastCalledWith('12.50')
  })

  it('bloque les décimales en trop', async () => {
    render(<MontantInput aria-label="Montant" decimales={2} />)
    const champ = screen.getByLabelText('Montant')
    await userEvent.type(champ, '1,234')
    expect(champ).toHaveValue('1,23')
  })

  it('refuse tout séparateur pour une devise sans décimales', async () => {
    render(<MontantInput aria-label="Montant" decimales={0} />)
    const champ = screen.getByLabelText('Montant')
    await userEvent.type(champ, '35,5')
    expect(champ).toHaveValue('355')
    expect(champ).toHaveAttribute('inputmode', 'numeric')
  })

  it('ne transmet aucun montant tant qu’aucun chiffre n’est tapé', async () => {
    const onChange = vi.fn()
    render(<MontantInput aria-label="Montant" decimales={2} onChange={onChange} />)
    await userEvent.type(screen.getByLabelText('Montant'), ',')
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('ne laisse pas l’appelant remplacer la saisie contrôlée', async () => {
    const onChange = vi.fn()
    render(<MontantInput aria-label="Montant" decimales={2} onChange={onChange} value="999" />)
    await userEvent.type(screen.getByLabelText('Montant'), '5')
    expect(screen.getByLabelText('Montant')).toHaveValue('5')
  })
})

describe('Champ', () => {
  it('conserve les repères existants et complète la description du champ', () => {
    render(<>
      <p id="contexte">Compte courant</p>
      <Champ libelle="Nom" aide="Nom affiché">
        <input id="nom-compte" required aria-describedby="contexte" />
      </Champ>
    </>)
    const champ = screen.getByLabelText('Nom')
    expect(champ).toHaveAttribute('id', 'nom-compte')
    expect(champ).toHaveAccessibleDescription('Compte courant Nom affiché')
    expect(champ).toBeRequired()
  })

  it('transmet les attributs à une fonction de rendu et rétablit l’aide après correction', () => {
    const vue = erreur => (
      <Champ libelle="Nom" obligatoire aide="Nom affiché" erreur={erreur}>
        {attributs => <input {...attributs} />}
      </Champ>
    )
    const { rerender } = render(vue('Nom manquant'))
    const champ = screen.getByLabelText('Nom')
    expect(champ).toBeInvalid()
    expect(champ).toBeRequired()
    rerender(vue(''))
    expect(champ).toHaveAccessibleDescription('Nom affiché')
    expect(champ).not.toHaveAttribute('aria-invalid')
  })

  it('relie le libellé, l’aide et l’erreur à un champ donné en élément', () => {
    const { rerender } = render(<Champ libelle="Nom" aide="Visible sur les listes."><input /></Champ>)
    const champ = screen.getByLabelText('Nom')
    expect(champ).toHaveAccessibleDescription('Visible sur les listes.')
    rerender(<Champ libelle="Nom" aide="Visible sur les listes." erreur="Champ obligatoire."><input /></Champ>)
    expect(screen.getByLabelText('Nom')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Nom')).toHaveAccessibleDescription('Champ obligatoire.')
  })
})

describe('Bouton', () => {
  it('ajoute la classe de l’appelant aux classes des fondations', () => {
    render(<Bouton className="large">Valider</Bouton>)
    expect(screen.getByRole('button', { name: 'Valider' })).toHaveClass('bouton', 'bouton--primaire', 'large')
  })
})

describe('Montant', () => {
  it('distingue zéro, taux manquant et indisponibilité explicite', () => {
    const { rerender, container } = render(<MontantOuNull montant={{ montant: '0.00', devise: 'USD' }} />)
    expect(container).toHaveTextContent('0,00 USD')
    rerender(<MontantOuNull montant={null} />)
    expect(container).toHaveTextContent('Taux manquant')
    rerender(<MontantOuNull montant={null} indisponible="Sans données" />)
    expect(container).toHaveTextContent('Sans données')
  })

  it('préserve le signe et la précision au-delà des entiers sûrs', () => {
    const { container } = render(<Montant montant="-9007199254740993.01" devise="USD" />)
    expect(container).toHaveTextContent('−9 007 199 254 740 993,01 USD')
  })
  it('affiche le montant en français avec sa devise', () => {
    render(<Montant montant="1500.00" devise="USD" signe />)
    // normalizer neutre : v\u00E9rifier l'espace ins\u00E9cable exacte, que Testing Library remplace par d\u00E9faut
    expect(screen.getByText('+1\u00A0500,00', { normalizer: (s) => s })).toBeInTheDocument()
    expect(screen.getByText('USD')).toBeInTheDocument()
    expect(screen.getByText('USD').parentElement.textContent).toBe('+1\u00A0500,00\u00A0USD')
  })
})

describe('ConfirmDialog', () => {
  it('ne confirme que si la confirmation est possible', async () => {
    const onConfirmer = vi.fn()
    const { rerender } = render(
      <ConfirmDialog ouvert titre="Annuler l’opération ?" libelleConfirmer="Annuler définitivement" onConfirmer={onConfirmer} onAnnuler={() => {}} confirmationPossible={false} />,
    )
    const bouton = screen.getByRole('button', { name: 'Annuler définitivement', hidden: true })
    expect(bouton).toBeDisabled()
    rerender(<ConfirmDialog ouvert titre="Annuler l’opération ?" libelleConfirmer="Annuler définitivement" onConfirmer={onConfirmer} onAnnuler={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Annuler définitivement', hidden: true }))
    expect(onConfirmer).toHaveBeenCalledOnce()
  })

  it('ignore Échap pendant l’envoi et rend le focus au déclencheur à la fermeture', async () => {
    const onAnnuler = vi.fn()
    function Exemple({ ouvert, enCours }) {
      return (
        <>
          <button type="button">Annuler l’opération</button>
          <ConfirmDialog ouvert={ouvert} titre="Annuler ?" libelleConfirmer="Confirmer" onConfirmer={() => {}} onAnnuler={onAnnuler} enCours={enCours} />
        </>
      )
    }
    const { rerender } = render(<Exemple ouvert={false} />)
    const declencheur = screen.getByRole('button', { name: 'Annuler l’opération' })
    declencheur.focus()
    rerender(<Exemple ouvert enCours />)
    const boite = screen.getByRole('dialog', { hidden: true })
    expect(boite).toHaveAccessibleName('Annuler ?')
    boite.dispatchEvent(new Event('cancel', { cancelable: true }))
    expect(onAnnuler).not.toHaveBeenCalled()
    screen.getByRole('button', { name: 'Garder', hidden: true }).focus()
    rerender(<Exemple ouvert enCours={false} />)
    screen.getByRole('dialog', { hidden: true }).dispatchEvent(new Event('cancel', { cancelable: true }))
    expect(onAnnuler).toHaveBeenCalledOnce()
    rerender(<Exemple ouvert={false} />)
    expect(declencheur).toHaveFocus()
  })

  it('rend aussi le focus sous StrictMode (double exécution des effets)', () => {
    function Exemple({ ouvert }) {
      return (
        <StrictMode>
          <button type="button">Ouvrir</button>
          {/* Monté déjà ouvert : c'est au montage que StrictMode exécute deux fois les effets. */}
          {ouvert && <ConfirmDialog ouvert titre="Annuler ?" libelleConfirmer="Confirmer" onConfirmer={() => {}} onAnnuler={() => {}} />}
        </StrictMode>
      )
    }
    const { rerender } = render(<Exemple ouvert={false} />)
    const declencheur = screen.getByRole('button', { name: 'Ouvrir' })
    declencheur.focus()
    rerender(<Exemple ouvert />)
    // jsdom ne déplace pas le focus à l'ouverture : on le met dans la boîte, comme un navigateur.
    screen.getByRole('button', { name: 'Garder', hidden: true }).focus()
    expect(declencheur).not.toHaveFocus()
    rerender(<Exemple ouvert={false} />)
    expect(declencheur).toHaveFocus()
  })
})
