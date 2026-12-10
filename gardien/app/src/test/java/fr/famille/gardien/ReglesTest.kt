package fr.famille.gardien

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ReglesTest {
    private val paris = ZoneId.of("Europe/Paris")
    // Mercredi 9 décembre 2026.
    private fun le(h: Int, m: Int = 0, jour: Int = 9) = ZonedDateTime.of(2026, 12, jour, h, m, 0, 0, paris)
    private val ms = { z: ZonedDateTime -> z.toInstant().toEpochMilli() }
    private val jeu = "org.chromium.webapk.jeu"
    private val jamais = setOf(jeu, "com.miui.home")
    private val mercredi = Plage(DayOfWeek.WEDNESDAY, 14 * 60, 16 * 60)
    private val horaire = Regle(setOf(Mode.HORAIRE), listOf(mercredi))

    private fun ouverte(paquet: String, regle: Regle?, etat: Etat = Etat(), quand: ZonedDateTime = le(10)) =
        Regles.decider(paquet, regle, etat, quand, jamais).ouverte

    @Test fun leJeuEtLAccueilNeSontJamaisBloques() {
        assertTrue(ouverte(jeu, Regle(setOf(Mode.TOUJOURS_BLOQUEE))))
        assertTrue(ouverte("com.miui.home", null))
    }

    @Test fun uneAppliSansModeNEstPasSurveillee() {
        assertTrue(ouverte("a", null))
        assertTrue(ouverte("a", Regle()))
    }

    @Test fun toujoursBloqueeEtToujoursPermise() {
        assertFalse(ouverte("a", Regle(setOf(Mode.TOUJOURS_BLOQUEE))))
        assertTrue(ouverte("a", Regle(setOf(Mode.TOUJOURS_PERMISE))))
    }

    @Test fun plageHoraire() {
        assertFalse(ouverte("a", horaire, quand = le(13, 59)))
        assertTrue(ouverte("a", horaire, quand = le(14)))
        assertTrue(ouverte("a", horaire, quand = le(15, 59)))
        assertFalse(ouverte("a", horaire, quand = le(16)))
        // Jeudi à 15 h : pas de plage.
        assertFalse(ouverte("a", horaire, quand = le(15, jour = 10)))
    }

    @Test fun prochainePlage() {
        val v = Regles.decider("a", horaire, Etat(), le(10), jamais)
        assertEquals(Prochaine(DayOfWeek.WEDNESDAY, 14 * 60, true), v.prochaine)
        assertEquals("Disponible à 14 h", Horaires.disponible(v.prochaine!!))
        // Après 16 h : mercredi prochain.
        val apres = Regles.decider("a", horaire, Etat(), le(17), jamais).prochaine!!
        assertEquals(Prochaine(DayOfWeek.WEDNESDAY, 14 * 60, false), apres)
        assertEquals("Disponible mercredi à 14 h", Horaires.disponible(apres))
        assertNull(Regles.prochainePlage(emptyList(), le(10)))
    }

    @Test fun demandeAvecDuree() {
        val bloquee = Regle(setOf(Mode.DEMANDE))
        assertFalse(ouverte("a", bloquee))
        val etat = Etat(demandes = mapOf("a" to ms(le(10)) + 30 * 60_000))
        assertTrue(ouverte("a", bloquee, etat, le(10, 29)))
        assertFalse(ouverte("a", bloquee, etat, le(10, 30)))
        // Une demande accordée ouvre même une appli « toujours bloquée » : le parent a tapé son code.
        assertTrue(ouverte("a", Regle(setOf(Mode.TOUJOURS_BLOQUEE)), etat, le(10, 5)))
        assertEquals(emptyMap<String, Long>(), Regles.nettoyer(etat, ms(le(11))).demandes)
    }

    @Test fun seanceDuJourJusquAMinuit() {
        val seance = Regle(setOf(Mode.SEANCE))
        val finie = Etat(seanceJour = "2026-12-09")
        assertFalse(ouverte("a", seance))
        assertTrue(ouverte("a", seance, finie, le(23, 59)))
        // Changement de jour : refermée à minuit.
        assertFalse(ouverte("a", seance, finie, le(0, 0, jour = 10)))
    }

    @Test fun lesModesSeCumulent() {
        val deux = Regle(setOf(Mode.HORAIRE, Mode.SEANCE), listOf(mercredi))
        assertTrue(ouverte("a", deux, quand = le(15)))
        assertTrue(ouverte("a", deux, Etat(seanceJour = "2026-12-09"), le(18)))
        assertFalse(ouverte("a", deux, quand = le(18)))
    }

    @Test fun playStoreEtParametresDemandentLeCodeParent() {
        for (p in Regles.PROTEGEES) {
            val v = Regles.decider(p, Regle(setOf(Mode.TOUJOURS_PERMISE)), Etat(toutDebloqueJusqua = ms(le(11))), le(10), jamais)
            assertFalse(v.ouverte)
            assertEquals(Pourquoi.PROTEGEE, v.pourquoi)
            assertTrue(ouverte(p, null, Etat(parentJusqua = ms(le(10, 10))), le(10)))
            assertTrue(ouverte(p, null, Etat(demandes = mapOf(p to ms(le(10, 15)))), le(10)))
        }
    }

    @Test fun lesParametresRestentProtegesMemeCommeAccueil() {
        // Xiaomi : com.android.settings répond aussi à « accueil ».
        val v = Regles.decider("com.android.settings", null, Etat(), le(10), jamais + "com.android.settings")
        assertFalse(v.ouverte)
        assertEquals(Pourquoi.PROTEGEE, v.pourquoi)
    }

    @Test fun toutDebloquerEtSuspendre() {
        val bloquee = Regle(setOf(Mode.TOUJOURS_BLOQUEE))
        assertTrue(ouverte("a", bloquee, Etat(toutDebloqueJusqua = ms(le(11))), le(10, 59)))
        assertFalse(ouverte("a", bloquee, Etat(toutDebloqueJusqua = ms(le(11))), le(11)))
        assertTrue(ouverte("a", bloquee, Etat(suspendu = true)))
        assertTrue(ouverte("com.android.vending", null, Etat(suspendu = true)))
    }

    @Test fun basculerLesModes() {
        assertEquals(setOf(Mode.TOUJOURS_PERMISE), Regles.basculer(setOf(Mode.HORAIRE, Mode.SEANCE), Mode.TOUJOURS_PERMISE, true))
        assertEquals(setOf(Mode.HORAIRE), Regles.basculer(setOf(Mode.TOUJOURS_BLOQUEE), Mode.HORAIRE, true))
        assertEquals(setOf(Mode.HORAIRE, Mode.SEANCE), Regles.basculer(setOf(Mode.HORAIRE), Mode.SEANCE, true))
        assertEquals(setOf(Mode.SEANCE), Regles.basculer(setOf(Mode.HORAIRE, Mode.SEANCE), Mode.HORAIRE, false))
    }

    @Test fun lireLesHoraires() {
        assertEquals(
            listOf(mercredi, Plage(DayOfWeek.SATURDAY, 10 * 60, 12 * 60 + 30)),
            Horaires.lire("mer 14h-16h, samedi 10h-12h30"),
        )
        assertEquals(listOf(Plage(DayOfWeek.MONDAY, 9 * 60 + 15, 10 * 60)), Horaires.lire("Lun 9:15-10"))
        assertEquals(emptyList<Plage>(), Horaires.lire(""))
        assertNull(Horaires.lire("mer 16h-14h"))
        assertNull(Horaires.lire("mercredi après-midi"))
        assertNull(Horaires.lire("mer 14h70-16h"))
        assertEquals("mer 14h-16h, sam 10h-12h30", Horaires.ecrire(Horaires.lire("sam 10h-12h30, mer 14h-16h")!!))
    }

    @Test fun seanceAccepteeSeulementAujourdhui() {
        val aujourdhui = LocalDate.of(2026, 12, 9)
        assertEquals("2026-12-09", Seance.accepter(Etat(), "2026-12-09", aujourdhui)?.seanceJour)
        assertNull(Seance.accepter(Etat(), "2026-12-08", aujourdhui))
    }
}
