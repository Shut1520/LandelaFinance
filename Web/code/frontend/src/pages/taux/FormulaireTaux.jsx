import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import MontantInput from '../../components/MontantInput.jsx'
import { formaterTaux } from '../../utils/montants.js'
import { messageErreur } from '../../utils/libelles.js'
import { afficherErreursChamps, erreurGenerale } from '../acces/formulaire.js'

const DECIMALES_TAUX = 4
const MOTIF_REQUIS = 'Le motif est obligatoire : sans lui, le changement n’est pas enregistré.'

export default function FormulaireTaux({ courant, fixation }) {
  const [aConfirmer, setAConfirmer] = useState(null)
  const [version, setVersion] = useState(0)
  const { control, register, handleSubmit, setError, reset, formState: { errors } } = useForm({
    defaultValues: { taux: null, motif: '' },
  })
  const generale = fixation.error?.code !== 'MOTIF_REQUIS' && erreurGenerale(fixation.error)

  function enregistrer(valeurs) {
    if (fixation.isPending) return
    const motif = valeurs.motif.trim()
    fixation.mutate({ taux: valeurs.taux, ...(motif ? { motif } : {}) }, {
      onSuccess: () => {
        setAConfirmer(null)
        reset()
        setVersion(n => n + 1)
      },
      onError: erreur => {
        setAConfirmer(null)
        if (erreur.code === 'MOTIF_REQUIS') setError('motif', { type: 'serveur', message: MOTIF_REQUIS })
        else afficherErreursChamps(erreur, setError)
      },
    })
  }

  function soumettre(valeurs) {
    if (fixation.isPending) return
    if (courant) setAConfirmer(valeurs)
    else enregistrer(valeurs)
  }

  return (
    <Carte balise="section" aria-labelledby="titre-fixer">
      <h2 id="titre-fixer">{courant ? 'Fixer un nouveau taux' : 'Fixer le taux de départ'}</h2>
      <form noValidate onSubmit={handleSubmit(soumettre)}>
        {generale && <Alerte ton="danger">{messageErreur(generale)}</Alerte>}
        <fieldset className="taux__champs" disabled={fixation.isPending}>
          <Champ libelle="Nouveau taux (CDF pour 1 USD)" obligatoire erreur={errors.taux?.message}>
            {attributs => (
              <Controller control={control} name="taux"
                rules={{ validate: v => (v !== null && Number(v) > 0) || 'Indiquez un taux strictement positif.' }}
                render={({ field }) => (
                  <MontantInput {...attributs} ref={field.ref} key={version} decimales={DECIMALES_TAUX}
                    onChange={v => { fixation.reset(); field.onChange(v) }} onBlur={field.onBlur} />
                )} />
            )}
          </Champ>
          <Champ libelle="Motif du changement" aide={courant ? undefined : 'Facultatif pour le taux de départ.'}
            obligatoire={Boolean(courant)} erreur={errors.motif?.message}>
            <textarea rows={2} maxLength={500}
              {...register('motif', { validate: v => !courant || v.trim() !== '' || MOTIF_REQUIS, onChange: () => fixation.reset() })} />
          </Champ>
        </fieldset>
        <div className="taux__actions">
          <Bouton type="submit" aria-disabled={fixation.isPending || undefined} aria-busy={fixation.isPending || undefined}>
            {fixation.isPending ? 'Enregistrement…' : 'Enregistrer le taux'}
          </Bouton>
          <p className="taux__succes" role="status">{fixation.isSuccess ? 'Taux enregistré.' : ''}</p>
        </div>
      </form>
      <ConfirmDialog ouvert={aConfirmer !== null} focusSurTitre titre="Remplacer le taux ?"
        libelleConfirmer="Remplacer le taux" enCours={fixation.isPending} onAnnuler={() => setAConfirmer(null)}
        onConfirmer={() => enregistrer(aConfirmer)}>
        {courant && aConfirmer && (
          <>
            <p>1 USD = {formaterTaux(courant.taux)} CDF → <strong>{formaterTaux(aConfirmer.taux)} CDF</strong></p>
            <p>Motif du changement · {aConfirmer.motif.trim()}</p>
            <p>Les opérations déjà enregistrées gardent leur taux.</p>
          </>
        )}
      </ConfirmDialog>
    </Carte>
  )
}
