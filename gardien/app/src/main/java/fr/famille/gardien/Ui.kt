package fr.famille.gardien

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** De quoi construire des écrans simples, en gros, sans fichier de mise en page. */
object Ui {
    const val PAPIER = 0xFFFFF8EC.toInt()
    const val ENCRE = 0xFF3B2F2A.toInt()
    const val ORANGE = 0xFFF2994A.toInt()
    const val VERT = 0xFF6FBF4A.toInt()
    const val GRIS = 0xFFE9DFD0.toInt()

    fun Activity.dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    /** Une colonne centrée qui défile, posée comme contenu de l'écran. */
    fun Activity.page(largeurMax: Int = 760): LinearLayout {
        val colonne = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(32), dp(40), dp(32), dp(40))
        }
        val cadre = LinearLayout(this).apply {
            gravity = Gravity.CENTER_HORIZONTAL
            addView(colonne, LinearLayout.LayoutParams(minOf(dp(largeurMax), resources.displayMetrics.widthPixels), WRAP_CONTENT))
        }
        setContentView(ScrollView(this).apply {
            setBackgroundColor(PAPIER)
            isFillViewport = true
            addView(cadre, MATCH_PARENT, WRAP_CONTENT)
        })
        return colonne
    }

    fun Activity.titre(texte: String, taille: Float = 34f) = TextView(this).apply {
        text = texte
        textSize = taille
        setTextColor(ENCRE)
        typeface = Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
        setPadding(0, dp(8), 0, dp(16))
    }

    fun Activity.texte(texte: String, taille: Float = 24f, centre: Boolean = true) = TextView(this).apply {
        text = texte
        textSize = taille
        setTextColor(ENCRE)
        gravity = if (centre) Gravity.CENTER else Gravity.START
        setPadding(0, dp(6), 0, dp(6))
        setLineSpacing(0f, 1.15f)
    }

    fun Activity.bouton(texte: String, couleur: Int = ORANGE, taille: Float = 24f, action: () -> Unit) = Button(this).apply {
        text = texte
        textSize = taille
        isAllCaps = false
        setTextColor(if (couleur == GRIS) ENCRE else Color.WHITE)
        background = GradientDrawable().apply {
            cornerRadius = dp(28).toFloat()
            setColor(couleur)
        }
        setPadding(dp(28), dp(16), dp(28), dp(16))
        setOnClickListener { action() }
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { setMargins(0, dp(8), 0, dp(8)) }
    }

    fun Activity.champCode(indice: String = "Code parent") = EditText(this).apply {
        hint = indice
        textSize = 30f
        gravity = Gravity.CENTER
        inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
        setTextColor(ENCRE)
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { setMargins(0, dp(8), 0, dp(8)) }
    }

    fun Activity.ligne(vararg vues: View) = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        for (v in vues) addView(v)
    }
}
