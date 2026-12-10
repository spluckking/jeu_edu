package fr.famille.gardien

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.ZonedDateTime

// La logique de décision du gardien, sans rien d'Android : elle se teste sur le PC (ReglesTest).

/** Les façons dont une appli peut être ouverte. Plusieurs se cumulent : un seul « oui » suffit. */
enum class Mode { TOUJOURS_PERMISE, HORAIRE, SEANCE, DEMANDE, TOUJOURS_BLOQUEE }

/** Une plage horaire d'un jour de la semaine, en minutes depuis minuit (fin exclue). */
data class Plage(val jour: DayOfWeek, val debut: Int, val fin: Int)

/** Ce que le parent a réglé pour une appli. Aucun mode : l'appli n'est pas surveillée. */
data class Regle(val modes: Set<Mode> = emptySet(), val plages: List<Plage> = emptyList())

/** Ce qui change au fil de la journée. Les heures sont en millisecondes depuis 1970. */
data class Etat(
    val suspendu: Boolean = false,
    /** « Tout débloquer pendant 1 h » (sauf Paramètres et Play Store). */
    val toutDebloqueJusqua: Long = 0,
    /** Le parent a tapé son code : tout est ouvert, y compris Paramètres et Play Store. */
    val parentJusqua: Long = 0,
    /** Applis ouvertes sur demande (code parent), jusqu'à une heure donnée. */
    val demandes: Map<String, Long> = emptyMap(),
    /** Le jour (AAAA-MM-JJ) où la séance du jour a été finie dans le jeu. */
    val seanceJour: String? = null,
)

enum class Pourquoi {
    JAMAIS_BLOQUEE, SUSPENDU, SESSION_PARENT, DEMANDE_ACCORDEE, TOUT_DEBLOQUE, NON_SURVEILLEE,
    TOUJOURS_PERMISE, HORAIRE, SEANCE_FINIE,
    /** Bloquée : Paramètres ou Play Store, ouverts seulement avec le code parent. */
    PROTEGEE,
    /** Bloquée : aucun mode ne l'ouvre en ce moment. */
    FERMEE,
}

/** Le prochain début de plage : le jour, l'heure en minutes, et si c'est aujourd'hui. */
data class Prochaine(val jour: DayOfWeek, val minutes: Int, val aujourdhui: Boolean)

data class Verdict(
    val ouverte: Boolean,
    val pourquoi: Pourquoi,
    /** Pour l'écran de blocage : les modes qui pourraient l'ouvrir. */
    val modes: Set<Mode> = emptySet(),
    val prochaine: Prochaine? = null,
)

object Regles {
    /** Toujours fermés sans le code parent : le Play Store et les Paramètres (où l'on couperait le gardien). */
    val PROTEGEES = setOf("com.android.vending", "com.android.settings", "com.xiaomi.misettings")

    fun decider(paquet: String, regle: Regle?, etat: Etat, maintenant: ZonedDateTime, jamaisBloquees: Set<String>): Verdict {
        val t = maintenant.toInstant().toEpochMilli()
        // Les Paramètres passent avant : sur Xiaomi, ils se déclarent aussi comme écran d'accueil.
        if (paquet in jamaisBloquees && paquet !in PROTEGEES) return Verdict(true, Pourquoi.JAMAIS_BLOQUEE)
        if (etat.suspendu) return Verdict(true, Pourquoi.SUSPENDU)
        if (t < etat.parentJusqua) return Verdict(true, Pourquoi.SESSION_PARENT)
        if (t < (etat.demandes[paquet] ?: 0)) return Verdict(true, Pourquoi.DEMANDE_ACCORDEE)
        if (paquet in PROTEGEES) return Verdict(false, Pourquoi.PROTEGEE, setOf(Mode.DEMANDE))
        if (t < etat.toutDebloqueJusqua) return Verdict(true, Pourquoi.TOUT_DEBLOQUE)
        if (regle == null || regle.modes.isEmpty()) return Verdict(true, Pourquoi.NON_SURVEILLEE)
        val modes = regle.modes
        if (Mode.TOUJOURS_BLOQUEE in modes) return Verdict(false, Pourquoi.FERMEE, setOf(Mode.TOUJOURS_BLOQUEE))
        if (Mode.TOUJOURS_PERMISE in modes) return Verdict(true, Pourquoi.TOUJOURS_PERMISE)
        if (Mode.HORAIRE in modes && dansUnePlage(regle.plages, maintenant)) return Verdict(true, Pourquoi.HORAIRE)
        if (Mode.SEANCE in modes && etat.seanceJour == maintenant.toLocalDate().toString()) return Verdict(true, Pourquoi.SEANCE_FINIE)
        val prochaine = if (Mode.HORAIRE in modes) prochainePlage(regle.plages, maintenant) else null
        return Verdict(false, Pourquoi.FERMEE, modes, prochaine)
    }

    fun dansUnePlage(plages: List<Plage>, maintenant: ZonedDateTime): Boolean {
        val m = maintenant.hour * 60 + maintenant.minute
        return plages.any { it.jour == maintenant.dayOfWeek && m >= it.debut && m < it.fin }
    }

    /** Le prochain début de plage dans les 7 jours (plus tard aujourd'hui compris). */
    fun prochainePlage(plages: List<Plage>, maintenant: ZonedDateTime): Prochaine? {
        val m = maintenant.hour * 60 + maintenant.minute
        for (i in 0..7) {
            val jour = maintenant.dayOfWeek.plus(i.toLong())
            val debut = plages.filter { it.jour == jour && (i > 0 || it.debut > m) }.minOfOrNull { it.debut } ?: continue
            return Prochaine(jour, debut, i == 0)
        }
        return null
    }

    /** Ce qui reste d'utile dans l'état : les demandes passées sont oubliées. */
    fun nettoyer(etat: Etat, maintenant: Long): Etat = etat.copy(demandes = etat.demandes.filterValues { it > maintenant })

    /** Les modes se cumulent, sauf « toujours permise » et « toujours bloquée » qui excluent les autres. */
    fun basculer(modes: Set<Mode>, mode: Mode, coche: Boolean): Set<Mode> = when {
        !coche -> modes - mode
        mode == Mode.TOUJOURS_PERMISE || mode == Mode.TOUJOURS_BLOQUEE -> setOf(mode)
        else -> modes - Mode.TOUJOURS_PERMISE - Mode.TOUJOURS_BLOQUEE + mode
    }
}

/** Les plages écrites par le parent : « mer 14h-16h, sam 10h-12h30 ». */
object Horaires {
    private val JOURS = listOf("lun", "mar", "mer", "jeu", "ven", "sam", "dim")
    private val PLAGE = Regex("""^\s*(lun|mar|mer|jeu|ven|sam|dim)\w*\.?\s+(\d{1,2})(?:\s*[h:]\s*(\d{2})?)?\s*-\s*(\d{1,2})(?:\s*[h:]\s*(\d{2})?)?\s*$""", RegexOption.IGNORE_CASE)

    /** null si une plage est mal écrite. */
    fun lire(texte: String): List<Plage>? {
        val morceaux = texte.split(',', ';', '\n').map { it.trim() }.filter { it.isNotEmpty() }
        return morceaux.map { morceau ->
            val r = PLAGE.matchEntire(morceau) ?: return null
            val (j, h1, m1, h2, m2) = r.destructured
            val debut = h1.toInt() * 60 + (m1.ifEmpty { "0" }).toInt()
            val fin = h2.toInt() * 60 + (m2.ifEmpty { "0" }).toInt()
            if (debut >= fin || fin > 24 * 60 || m1.ifEmpty { "0" }.toInt() > 59 || m2.ifEmpty { "0" }.toInt() > 59) return null
            Plage(DayOfWeek.of(JOURS.indexOf(j.lowercase()) + 1), debut, fin)
        }
    }

    fun heure(minutes: Int): String = if (minutes % 60 == 0) "${minutes / 60} h" else "${minutes / 60} h ${"%02d".format(minutes % 60)}"

    fun ecrire(plages: List<Plage>): String = plages.sortedWith(compareBy({ it.jour }, { it.debut })).joinToString(", ") {
        "${JOURS[it.jour.value - 1]} ${heure(it.debut).replace(" ", "")}-${heure(it.fin).replace(" ", "")}"
    }

    private val NOMS = listOf("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
    fun nomDuJour(jour: DayOfWeek): String = NOMS[jour.value - 1]

    /** « Disponible à 17 h » ou « Disponible mercredi à 14 h ». */
    fun disponible(p: Prochaine): String =
        if (p.aujourdhui) "Disponible à ${heure(p.minutes)}" else "Disponible ${nomDuJour(p.jour)} à ${heure(p.minutes)}"
}

/** Le jour où la séance du jour est finie : seulement aujourd'hui, sinon rien. */
object Seance {
    fun accepter(etat: Etat, jour: String, aujourdhui: LocalDate): Etat? = if (jour == aujourdhui.toString()) etat.copy(seanceJour = jour) else null
}
