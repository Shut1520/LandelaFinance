import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import MontantInput from '../../components/MontantInput.jsx'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES } from '../../services/comptes.js'
import { CLES_TAUX, fixerTaux } from '../../services/taux.js'
import { formaterTaux } from '../../utils/montants.js'
import { messageErreur } from '../../utils/libelles.js'
import { afficherErreursChamps, erreurGenerale } from '../acces/formulaire.js'

const DECIMALES_TAUX = 4
const MOTIF_REQUIS = 'Le motif est obligatoire : sans lui, le changement n’est pas enregistré.'

/**
 * Fixer le taux (FXR-02). Le motif est obligatoire dès qu'un taux existe ;
 * le remplacement montre l'ancien et le nouveau taux avant confirmation (UC-007).
 */
export default function FormulaireTaux({ courant }) {
  const client = useQueryClient()
  const [aConfirmer, setAConfirmer] = useState(null)
  const [cle, setCle] = useState(nouvelleCleIdempotence)
  const [version, setVersion] = useState(0) // repart d'une saisie vide après un enregistrement
  const { control, register, handleSubmit, setError, reset, formState: { errors } } = useForm({ defaultValues: { taux: null, motif: '' } })
  const fixation = useMutation({
    mutationFn: (v) => fixerTaux({ taux: v.taux, ...(v.motif.trim() ? { motif: v.motif.trim() } : {}) }, cle),
    onSuccess: () => {
      setAConfirmer(null)
      setCle(nouvelleCleIdempotence())
      reset()
      setVersion((n) => n + 1)
      client.invalidateQueries({ queryKey: CLES_TAUX.tous })
      client.invalidateQueries({ queryKey: CLES.patrimoine })
    },
    onError: (e) => {
      setAConfirmer(null)
      if (e.code === 'MOTIF_REQUIS') setError('motif', { type: 'serveur', message: MOTIF_REQUIS })
      else afficherErreursChamps(e, setError)
    },
  })
  const envoyer = (v) => {
    if (fixation.isPending) return
    if (courant) setAConfirmer(v)
    else fixation.mutate(v)
  }
  const generale = fixation.error?.code !== 'MOTIF_REQUIS' && erreurGenerale(fixation.error)
  return (
    <section aria-labelledby="titre-fixer">
      <h2 id="titre-fixer">{courant ? 'Fixer un nouveau taux' : 'Fixer le taux de départ'}</h2>
      <form noValidate onSubmit={handleSubmit(envoyer)} aria-busy={fixation.isPending}>
        {generale && <p className="bandeau-erreur" role="alert">{messageErreur(generale)}</p>}
        <Champ libelle="Nouveau taux (CDF pour 1 USD)" obligatoire erreur={errors.taux?.message}>
          {(attributs) => (
            <Controller
              control={control}
              name="taux"
              rules={{ validate: (v) => (v !== null && Number(v) > 0) || 'Indiquez un taux strictement positif.' }}
              render={({ field }) => (
                <MontantInput
                  {...attributs}
                  ref={field.ref}
                  key={version}
                  decimales={DECIMALES_TAUX}
                  onChange={(v) => { fixation.reset(); field.onChange(v) }}
                  onBlur={field.onBlur}
                />
              )}
            />
          )}
        </Champ>
        <Champ libelle="Motif du changement" obligatoire={Boolean(courant)} erreur={errors.motif?.message}>
          <input
            placeholder="Dites pourquoi le taux change"
            maxLength={500}
            {...register('motif', { validate: (v) => !courant || v.trim() !== '' || MOTIF_REQUIS, onChange: () => fixation.reset() })}
          />
        </Champ>
        <Bouton type="submit">{fixation.isPending ? 'Enregistrement…' : 'Enregistrer le taux'}</Bouton>
        <p className="message-succes" role="status">{fixation.isSuccess ? 'Taux enregistré.' : ''}</p>
      </form>
      <ConfirmDialog
        ouvert={aConfirmer !== null}
        titre="Remplacer le taux ?"
        libelleConfirmer="Remplacer le taux"
        enCours={fixation.isPending}
        onAnnuler={() => setAConfirmer(null)}
        onConfirmer={() => { if (!fixation.isPending) fixation.mutate(aConfirmer) }}
      >
        {courant && aConfirmer && (
          <p>
            1 USD = {formaterTaux(courant.taux)} CDF → <strong>{formaterTaux(aConfirmer.taux)} CDF</strong>.
            Les opérations déjà enregistrées gardent leur taux.
          </p>
        )}
      </ConfirmDialog>
    </section>
  )
}
