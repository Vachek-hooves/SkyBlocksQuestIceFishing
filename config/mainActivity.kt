package com.foley.reroni.combocandy

import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.work.BackoffPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import kotlinx.coroutines.delay
import okhttp3.OkHttpClient
import java.util.concurrent.TimeUnit
import kotlin.text.contains
import kotlin.text.trim




class MainActivity : ComponentActivity() {
    private lateinit var prefs: SharedPreferences
    private val http = OkHttpClient()
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = AppUtils.prefs(this)
        if (!prefs.contains(AppKeys.TIMESTAMP_UID)) {
            prefs.edit().putString(AppKeys.TIMESTAMP_UID, AppUtils.generateTsUid()).apply()
        }
        handleDeeplinkIntent(intent)
        setContent { AppContent() }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent == null) return
        handleDeeplinkIntent(intent)
    }

    private fun handleDeeplinkIntent(incoming: Intent) {
        val extracted = extractCampaignFromFacebookIntent(incoming)
        if (!extracted.isNullOrBlank()) {
            prefs.edit().putString("deeplink_campaign", extracted).apply()
            Log.d("MyLog", "DEEPLINK CAMPAIGN = $extracted")
        }else{
            Log.d("MyLog", "NOT DEEPLINK CAMPAIGN = $extracted")
        }
    }
    @Composable
    fun AppContent() {
        var state by remember { mutableStateOf(AppKeys.LOADING) }
        LaunchedEffect(Unit) {
            val fullStart = System.currentTimeMillis()
            val ts = prefs.getString(AppKeys.TIMESTAMP_UID, "") ?: ""
            val saved = prefs.getString(AppKeys.RAW_STR, null)
            if (!saved.isNullOrBlank()) {
                openWeb(buildFinalLink(saved))
                state = AppKeys.DONE
                return@LaunchedEffect
            }
            val cloakChecked = prefs.getBoolean(AppKeys.CLOAK_CHECKED, false)
            if (!cloakChecked) {
                val cloakStart = System.currentTimeMillis()
                val resp = try {
                    ApiProvider.cloakApi.check(AppConfig.PATH)
                } catch (_: Throwable) {
                    null
                }
                val cloakMs = System.currentTimeMillis() - cloakStart
                Log.d("MyLog", "⏱ CLOAK = ${cloakMs.msToSec()}s")
                prefs.edit().putBoolean(AppKeys.CLOAK_CHECKED, true).apply()
                val code = resp?.code() ?: -1
                if (code == 404) {
                    prefs.edit().putBoolean(AppKeys.CAN_INIT, false).apply()
                    state = AppKeys.GAME
                    return@LaunchedEffect
                }
                if (code != 200) {
                    state = AppKeys.GAME
                    return@LaunchedEffect
                }
                AppUtils.sendEvent(
                    http,
                    AppConfig.BASE,
                    AppConfig.PATH,
                    AppConfig.EVENT_UNIQ_VISIT,
                    ts
                )
                prefs.edit().putBoolean(AppKeys.CAN_INIT, true).apply()
            }
            if (prefs.getBoolean(AppKeys.CAN_INIT, false)) {
                enqueueInitWorker()
                repeat(120) { sec ->
                    delay(1000)
                    val raw = prefs.getString(AppKeys.RAW_STR, null)
                    if (!raw.isNullOrBlank()) {
                        openWeb(buildFinalLink(raw))
                        state = AppKeys.DONE
                        return@LaunchedEffect
                    }
                }
                val code = prefs.getInt(AppKeys.INIT_CODE, -1)
                if (code != 200) {
                    openWeb(buildFinalLink(""))
                    state = AppKeys.DONE
                    val fullMs = System.currentTimeMillis() - fullStart
                    Log.d("MyLog", "⏱ FULL FLOW = ${fullMs.msToSec()}s")
                    return@LaunchedEffect
                }
            }
            state = AppKeys.GAME
        }
        when (state) {
            AppKeys.LOADING -> {
                MaterialTheme(
                    colorScheme = darkColorScheme(
                        primary = Color(0xFFFFC107),
                        secondary = Color(0xFF80DEEA),
                        tertiary = Color(0xFFFF80AB),
                        surface = Color(0xFF101318),
                        background = Color(0xFF0B0E12)
                    )
                ){
                    Surface(Modifier.fillMaxSize()){
                        LoadingScreen {}
                    }
                }
            }
            AppKeys.GAME -> {
                ComboCandyApp()
            }
            AppKeys.DONE -> {
                ComboCandyApp()
            }
        }
    }

    private fun enqueueInitWorker() {
        WorkManager.getInstance(this).enqueueUniqueWork(
            AppKeys.INIT_WORCKER,
            ExistingWorkPolicy.REPLACE,
            OneTimeWorkRequestBuilder<InitWorker>()
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()
        )
    }

    private fun extractCampaignFromFacebookIntent(incoming: Intent): String? {

        incoming.data?.let { uri ->
            parseCampaignFromUri(uri)?.let { return it }
        }

        incoming.extras?.getBundle("al_applink_data")?.let { al ->
            val targetUrl = al.getString("target_url")
                ?: al.getBundle("extras")?.getString("target_url")
                ?: al.getBundle("extras")?.getString("deeplink")
                ?: al.getBundle("extras")?.getString("url")

            if (!targetUrl.isNullOrBlank()) {
                parseCampaignFromUri(Uri.parse(targetUrl))?.let { return it }
            }
        }

        val json = incoming.extras?.getString("com.facebook.platform.APPLINK_ARGS")
        if (!json.isNullOrBlank()) {
            runCatching {
                val root = org.json.JSONObject(json)
                val direct = root.optString("target_url")
                if (!direct.isNullOrBlank()) {
                    parseCampaignFromUri(Uri.parse(direct))?.let { return it }
                }
            }
        }

        return null
    }

    private fun parseCampaignFromUri(uri: Uri): String? {
        val byCampaign = uri.getQueryParameter("campaign")
        if (!byCampaign.isNullOrBlank()) return byCampaign.trim()
        val byUtm = uri.getQueryParameter("utm_campaign")
        if (!byUtm.isNullOrBlank()) return byUtm.trim()
        val rawQuery = uri.encodedQuery ?: uri.query
        if (!rawQuery.isNullOrBlank() && !rawQuery.contains("=")) {
            return Uri.decode(rawQuery).trim()
        }
        return null
    }



    private suspend fun buildFinalLink(raw: String): String {

        val ts = prefs.getString(AppKeys.TIMESTAMP_UID, "") ?: ""
        val osId = AppUtils.getOneSignalId(this)

        var link = "${AppConfig.BASE}${AppConfig.PATH}"

        link = AppUtils.appendParam(link, AppConfig.CLOAK_PARAM_KEY, AppConfig.CLOAK_PARAM_VALUE)
        link = AppUtils.appendParam(link, AppConfig.P_TIMESTAMP_UID, ts)
        link = AppUtils.appendParam(link, AppConfig.P_ONESIGNAL_ID, osId)
        link = AppUtils.appendParam(link, AppConfig.P_IDFV, AppUtils.getAndroidId(this))

        val openedByPush = prefs.getBoolean(AppKeys.PUSH_ONE_TIME, false)
        if (openedByPush) {
            link = AppUtils.appendParam(link, "push", "true")

            prefs.edit()
                .putBoolean(AppKeys.PUSH_ONE_TIME, false)
                .putString(AppKeys.PUSH_PENDING_TYPE, null)
                .putString(AppKeys.PUSH_CLICK_URL, null)
                .apply()

            Log.d("MyLog", "push=true ADDED and flags RESET")
        }

        if (raw.isNotBlank()) {
            raw.removePrefix("&").split("&").forEach { pair ->
                val i = pair.indexOf("=")
                if (i > 0) {
                    val k = pair.substring(0, i)
                    val v = pair.substring(i + 1)
                    link += if (link.contains("?")) "&${Uri.encode(k)}=$v"
                    else "?${Uri.encode(k)}=$v"
                }
            }
        }

        val code = prefs.getInt(AppKeys.INIT_CODE, -1)

        if (code != 200) {
            val gaid = AppUtils.getGaidOrFallback(this)
            val ref = AppUtils.getInstallReferrer(this)
            link = AppUtils.appendParam(link, "idfa", gaid)
            link = AppUtils.appendParam(link, "sub20", ref)
        }
        link = AppUtils.appendParam(link, "custom_user_id", "${Build.MODEL}_|_Build/${Build.ID}")
        Log.d("MyLog", "filak link - $link")

        return link
    }

    private fun openWeb(link: String) {
        val ts = prefs.getString(AppKeys.TIMESTAMP_UID, "") ?: ""

        AppUtils.sendEvent(http, AppConfig.BASE, AppConfig.PATH, AppConfig.EVENT_WEBVIEW_OPEN, ts)

        startActivity(
            Intent(this, CoreActivity::class.java).putExtra(packageName, link)
        )
        finish()
    }
}