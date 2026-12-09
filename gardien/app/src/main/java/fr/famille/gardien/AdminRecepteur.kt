package fr.famille.gardien

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

/**
 * L'administrateur de l'appareil : tant qu'il est actif, Android refuse de désinstaller le
 * gardien. On le retire depuis les réglages parent (derrière le code), jamais depuis
 * les Paramètres, qui sont bloqués sans le code.
 */
class AdminRecepteur : DeviceAdminReceiver() {
    override fun onDisableRequested(context: Context, intent: Intent): CharSequence =
        "Sans cette protection, le gardien peut être désinstallé sans le code parent."
}
