package fr.famille.gardien

import android.content.Context
import android.content.SharedPreferences
import java.time.DayOfWeek
import org.json.JSONArray
import org.json.JSONObject

/** Tout ce que le gardien garde sur la tablette (SharedPreferences, jamais ailleurs). */
class Stockage(context: Context) {
    val prefs: SharedPreferences = context.applicationContext.getSharedPreferences("gardien", Context.MODE_PRIVATE)

    // Code parent : empreinte et sel seulement.
    val aUnCodeParent get() = prefs.contains("code_empreinte")
    fun definirCodeParent(code: String) {
        val sel = CodeParent.nouveauSel()
        prefs.edit().putString("code_sel", sel).putString("code_empreinte", CodeParent.empreinte(code, sel)).apply()
    }
    fun codeParentJuste(code: String): Boolean {
        val sel = prefs.getString("code_sel", null) ?: return false
        val e = prefs.getString("code_empreinte", null) ?: return false
        return CodeParent.verifier(code, sel, e)
    }

    /** La clé partagée avec le jeu, créée au premier besoin. */
    fun cleJeu(): String = prefs.getString("cle_jeu", null) ?: nouvelleCleJeu()
    fun cleJeuSiPresente(): String? = prefs.getString("cle_jeu", null)
    fun nouvelleCleJeu(): String = Signature.nouvelleCle().also { prefs.edit().putString("cle_jeu", it).apply() }

    var regles: Map<String, Regle>
        get() {
            val o = JSONObject(prefs.getString("regles", "{}") ?: "{}")
            return o.keys().asSequence().associateWith { lireRegle(o.getJSONObject(it)) }
        }
        set(v) {
            val o = JSONObject()
            for ((p, r) in v) if (r.modes.isNotEmpty() || r.plages.isNotEmpty()) o.put(p, ecrireRegle(r))
            prefs.edit().putString("regles", o.toString()).apply()
        }

    var etat: Etat
        get() {
            val o = JSONObject(prefs.getString("etat", "{}") ?: "{}")
            val d = o.optJSONObject("demandes") ?: JSONObject()
            return Etat(
                suspendu = o.optBoolean("suspendu"),
                toutDebloqueJusqua = o.optLong("toutDebloqueJusqua"),
                parentJusqua = o.optLong("parentJusqua"),
                demandes = d.keys().asSequence().associateWith { d.getLong(it) },
                seanceJour = if (o.has("seanceJour")) o.getString("seanceJour") else null,
            )
        }
        set(e) {
            val o = JSONObject()
                .put("suspendu", e.suspendu)
                .put("toutDebloqueJusqua", e.toutDebloqueJusqua)
                .put("parentJusqua", e.parentJusqua)
                .put("demandes", JSONObject(e.demandes))
            if (e.seanceJour != null) o.put("seanceJour", e.seanceJour)
            prefs.edit().putString("etat", o.toString()).apply()
        }

    fun changerEtat(f: (Etat) -> Etat) {
        etat = f(Regles.nettoyer(etat, System.currentTimeMillis()))
    }

    private fun lireRegle(o: JSONObject): Regle {
        val modes = o.optJSONArray("modes") ?: JSONArray()
        val plages = o.optJSONArray("plages") ?: JSONArray()
        return Regle(
            (0 until modes.length()).mapNotNull { runCatching { Mode.valueOf(modes.getString(it)) }.getOrNull() }.toSet(),
            (0 until plages.length()).map { plages.getJSONObject(it) }.map { Plage(DayOfWeek.of(it.getInt("jour")), it.getInt("debut"), it.getInt("fin")) },
        )
    }

    private fun ecrireRegle(r: Regle) = JSONObject()
        .put("modes", JSONArray(r.modes.map { it.name }))
        .put("plages", JSONArray(r.plages.map { JSONObject().put("jour", it.jour.value).put("debut", it.debut).put("fin", it.fin) }))
}
