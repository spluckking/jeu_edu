package fr.famille.gardien

import java.security.MessageDigest
import java.security.SecureRandom
import java.time.LocalDate
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * La signature « séance du jour finie », la même que dans le jeu (src/ville/gardien.ts) :
 * HMAC-SHA256 de « jeu_edu|seance|AAAA-MM-JJ », tronqué à 8 octets en hexadécimal.
 * La clé est un code de 16 caractères créé ici et recopié par le parent dans le jeu.
 */
object Signature {
    const val ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    const val LONGUEUR = 16

    fun message(jour: String) = "jeu_edu|seance|$jour"

    fun signer(cle: String, jour: String): String {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(cle.toByteArray(Charsets.UTF_8), "HmacSHA256"))
        return mac.doFinal(message(jour).toByteArray(Charsets.UTF_8)).copyOf(8).joinToString("") { "%02x".format(it) }
    }

    fun verifier(cle: String, jour: String, signature: String): Boolean =
        MessageDigest.isEqual(signer(cle, jour).toByteArray(), signature.lowercase().toByteArray())

    /** Le code du jour, 6 chiffres, le même que dans le jeu et que celui envoyé par le rêve. */
    fun codeDuJour(cle: String, jour: String): String {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(cle.toByteArray(Charsets.UTF_8), "HmacSHA256"))
        val h = mac.doFinal("jeu_edu|code|$jour".toByteArray(Charsets.UTF_8))
        val n = ((h[0].toLong() and 0xff) shl 24) or ((h[1].toLong() and 0xff) shl 16) or ((h[2].toLong() and 0xff) shl 8) or (h[3].toLong() and 0xff)
        return (n % 1_000_000).toString().padStart(6, '0')
    }

    /** Le code tapé (espaces permis) est-il celui d'aujourd'hui ? */
    fun codeJuste(cle: String?, tape: String, aujourdhui: LocalDate): Boolean {
        if (cle == null) return false
        val chiffres = tape.filter { it.isDigit() }
        return chiffres.length == 6 && MessageDigest.isEqual(codeDuJour(cle, aujourdhui.toString()).toByteArray(), chiffres.toByteArray())
    }

    fun nouvelleCle(hasard: SecureRandom = SecureRandom()): String = (1..LONGUEUR).map { ALPHABET[hasard.nextInt(ALPHABET.length)] }.joinToString("")

    fun lisible(cle: String): String = cle.chunked(4).joinToString("-")

    enum class Resultat { ACCEPTEE, PAS_DE_CLE, PAS_AUJOURDHUI, FAUSSE }

    /** Ce que le gardien fait d'un lien venu du jeu. */
    fun examiner(cle: String?, jour: String?, signature: String?, aujourdhui: LocalDate): Resultat = when {
        cle == null -> Resultat.PAS_DE_CLE
        jour != aujourdhui.toString() -> Resultat.PAS_AUJOURDHUI
        signature == null || !verifier(cle, jour, signature) -> Resultat.FAUSSE
        else -> Resultat.ACCEPTEE
    }
}

/** Le code parent : jamais gardé en clair, seulement son empreinte (PBKDF2) avec un sel. */
object CodeParent {
    fun valide(code: String) = code.length in 4..8 && code.all { it.isDigit() }

    fun nouveauSel(hasard: SecureRandom = SecureRandom()): String = ByteArray(16).also { hasard.nextBytes(it) }.joinToString("") { "%02x".format(it) }

    fun empreinte(code: String, sel: String): String {
        val spec = PBEKeySpec(code.toCharArray(), sel.toByteArray(), 20_000, 256)
        return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded.joinToString("") { "%02x".format(it) }
    }

    fun verifier(code: String, sel: String, empreinte: String) = MessageDigest.isEqual(empreinte(code, sel).toByteArray(), empreinte.toByteArray())
}
