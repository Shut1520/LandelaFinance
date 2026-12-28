import Champ from '../../components/Champ.jsx'
import { FREQUENCES_RECURRENCE, REGLES_JOUR_ABSENT, REGLES_JOUR_NON_OUVRE, formaterDate } from '../../utils/libelles.js'

export default function RegleRecurrence({ saisie, changer, erreurs, erreurFin, erreurJour, dateParDefaut, contexte = 'Le service détermine la première échéance selon ces règles et les jours ouvrés configurés.' }) {
  return (
    <div className="formulaire-prevision__champs">
      <Champ libelle="Fréquence" obligatoire erreur={erreurs['recurrence.frequence']}>
        <select value={saisie.frequence} onChange={e => changer('frequence', e.target.value)}>
          {Object.entries(FREQUENCES_RECURRENCE).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
        </select>
      </Champ>
      {saisie.frequence === 'MENSUELLE' && (
        <Champ libelle="Jour du mois" aide="Sans choix, le service utilise le jour de la date de début." erreur={erreurJour || erreurs['recurrence.jour_du_mois']}>
          <input type="number" min="1" max="31" value={saisie.jour} onChange={e => changer('jour', e.target.value)} />
        </Champ>
      )}
      <Champ libelle="Début de la récurrence" obligatoire={!dateParDefaut} aide={dateParDefaut ? `Si vide, le service part du ${formaterDate(dateParDefaut)}.` : undefined} erreur={erreurs['recurrence.date_debut']}>
        <input required={!dateParDefaut} type="date" value={saisie.debut} onChange={e => changer('debut', e.target.value)} />
      </Champ>
      <Champ libelle="Fin de la récurrence" aide="Laisser vide pour une récurrence sans fin." erreur={erreurFin || erreurs['recurrence.date_fin']}>
        <input type="date" min={saisie.debut || dateParDefaut} value={saisie.fin} onChange={e => changer('fin', e.target.value)} />
      </Champ>
      {saisie.frequence !== 'HEBDOMADAIRE' && (
        <Champ libelle="Si le jour n’existe pas" erreur={erreurs['recurrence.regle_jour_absent']}>
          <select value={saisie.absence} onChange={e => changer('absence', e.target.value)}>
            {Object.entries(REGLES_JOUR_ABSENT).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
          </select>
        </Champ>
      )}
      <Champ libelle="Si le jour est non ouvré" erreur={erreurs['recurrence.regle_jour_non_ouvre']}>
        <select value={saisie.nonOuvre} onChange={e => changer('nonOuvre', e.target.value)}>
          {Object.entries(REGLES_JOUR_NON_OUVRE).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
        </select>
      </Champ>
      <p className="legende formulaire-prevision__large">{contexte}</p>
    </div>
  )
}
