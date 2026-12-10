package fr.famille.gardien

import java.security.SecureRandom
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SignatureTest {
    private val cle = "ABCDEFGHJKLMNPQR"
    private val aujourdhui = LocalDate.of(2026, 12, 9)

    /** Le même vecteur que src/ville/gardien.test.ts : le jeu et le gardien doivent s'accorder. */
    @Test fun memeSignatureQueLeJeu() {
        assertEquals("jeu_edu|seance|2026-12-09", Signature.message("2026-12-09"))
        assertEquals("dabc646ddac7e776", Signature.signer(cle, "2026-12-09"))
    }

    /** Le même vecteur que src/ville/gardien.test.ts et scripts/code-du-jour.mjs. */
    @Test fun codeDuJour() {
        assertEquals("066564", Signature.codeDuJour(cle, "2026-12-09"))
        assertEquals("976736", Signature.codeDuJour(cle, "2026-12-10"))
        assertTrue(Signature.codeJuste(cle, "066 564", aujourdhui))
        assertFalse(Signature.codeJuste(cle, "066565", aujourdhui))
        assertFalse(Signature.codeJuste(cle, "976736", aujourdhui))
        assertFalse(Signature.codeJuste(null, "066564", aujourdhui))
    }

    @Test fun examinerUnLien() {
        val sig = Signature.signer(cle, "2026-12-09")
        assertEquals(Signature.Resultat.ACCEPTEE, Signature.examiner(cle, "2026-12-09", sig, aujourdhui))
        assertEquals(Signature.Resultat.ACCEPTEE, Signature.examiner(cle, "2026-12-09", sig.uppercase(), aujourdhui))
        assertEquals(Signature.Resultat.PAS_AUJOURDHUI, Signature.examiner(cle, "2026-12-08", Signature.signer(cle, "2026-12-08"), aujourdhui))
        assertEquals(Signature.Resultat.FAUSSE, Signature.examiner(cle, "2026-12-09", "0000000000000000", aujourdhui))
        assertEquals(Signature.Resultat.FAUSSE, Signature.examiner(cle, "2026-12-09", null, aujourdhui))
        assertEquals(Signature.Resultat.FAUSSE, Signature.examiner("BBBBBBBBBBBBBBBB", "2026-12-09", sig, aujourdhui))
        assertEquals(Signature.Resultat.PAS_DE_CLE, Signature.examiner(null, "2026-12-09", sig, aujourdhui))
    }

    @Test fun nouvelleCle() {
        val c = Signature.nouvelleCle(SecureRandom())
        assertEquals(16, c.length)
        assertTrue(c.all { it in Signature.ALPHABET })
        assertNotEquals(c, Signature.nouvelleCle(SecureRandom()))
        assertEquals("ABCD-EFGH-JKLM-NPQR", Signature.lisible(cle))
    }

    @Test fun codeParent() {
        assertTrue(CodeParent.valide("1234"))
        assertFalse(CodeParent.valide("123"))
        assertFalse(CodeParent.valide("12a4"))
        val sel = CodeParent.nouveauSel()
        val e = CodeParent.empreinte("2580", sel)
        assertTrue(CodeParent.verifier("2580", sel, e))
        assertFalse(CodeParent.verifier("2581", sel, e))
        assertNotEquals(e, CodeParent.empreinte("2580", CodeParent.nouveauSel()))
    }
}
