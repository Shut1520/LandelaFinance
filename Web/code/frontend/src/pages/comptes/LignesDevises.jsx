import { Controller, useFieldArray, useWatch } from 'react-hook-form'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import MontantInput from '../../components/MontantInput.jsx'

/**
 * Devises tenues et soldes de départ (CPT-02) : une ligne par devise, sans doublon.
 * Le solde de départ est facultatif (zéro par défaut) ; changer la devise vide sa saisie.
 */
export default function LignesDevises({ control, register, setValue, setFocus, errors, devises, enCours }) {
  const { fields, append, remove } = useFieldArray({ control, name: 'devises' })
  const choisies = useWatch({ control, name: 'devises' }).map((d) => d.devise)
  const libres = devises.filter((d) => !choisies.includes(d.code))
  const decimales = Object.fromEntries(devises.map((d) => [d.code, d.decimales]))
  return (
    <fieldset className="devises-compte" disabled={enCours}>
      <legend>Devises tenues par ce compte</legend>
      {errors.devises?.message && <p className="bandeau-erreur" role="alert">{errors.devises.message}</p>}
      {fields.map((ligne, i) => {
        const code = choisies[i]
        return (
          <div className="ligne-devise" key={ligne.id}>
            <Champ libelle="Devise" erreur={errors.devises?.[i]?.devise?.message}>
              <select {...register(`devises.${i}.devise`, { onChange: () => setValue(`devises.${i}.solde_initial`, null) })}>
                {devises.filter((d) => d.code === code || !choisies.includes(d.code)).map((d) => (
                  <option key={d.code} value={d.code}>{d.code}</option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Solde de départ" erreur={errors.devises?.[i]?.solde_initial?.message}>
              {(attributs) => (
                <Controller
                  control={control}
                  name={`devises.${i}.solde_initial`}
                  render={({ field }) => (
                    <MontantInput {...attributs} ref={field.ref} key={code} decimales={decimales[code] ?? 2} placeholder="0" onChange={field.onChange} onBlur={field.onBlur} />
                  )}
                />
              )}
            </Champ>
            {fields.length > 1 && (
              <Bouton variante="lien" onClick={() => { remove(i); setTimeout(() => setFocus(`devises.${Math.max(0, i - 1)}.devise`)) }} aria-label={`Retirer ${code}`}>Retirer</Bouton>
            )}
          </div>
        )
      })}
      {libres.length > 0 && (
        <Bouton variante="secondaire" onClick={() => append(
          { devise: libres[0].code, solde_initial: null },
          { focusName: `devises.${fields.length}.devise` },
        )}>Ajouter une devise</Bouton>
      )}
    </fieldset>
  )
}
