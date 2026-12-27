package com.koms.app.data

import android.content.Context
import com.koms.app.core.database.CachedBeltLevelEntity
import com.koms.app.core.database.CachedDojoEntity
import com.koms.app.core.database.KomsDao
import com.koms.app.core.database.PendingAttendanceEntity
import com.koms.app.core.network.BeltLevelDto
import com.koms.app.core.network.DojoDto
import com.koms.app.core.network.KomsApiService
import com.koms.app.core.network.MeResponse
import com.koms.app.core.network.PublicHomeResponse
import com.koms.app.core.network.StudentAppRequest
import com.koms.app.core.network.SupabaseAuthClient
import com.koms.app.core.security.SecureSessionStore
import com.koms.app.core.sync.AttendanceSyncWorker
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import java.util.UUID
import javax.inject.Inject
import javax.inject.Singleton

/** Pure helper determining whether a Senior account has an explicit permission key. */
fun hasSeniorPermission(permissions: List<String>, key: String): Boolean =
    permissions.any { it.equals(key, ignoreCase = true) }

/** Pure helper mapping trusted server `/api/v1/me` response to portal destination. */
fun resolvePortalDestination(me: MeResponse): String {
    if (me.accountStatus != "ACTIVE") return "account_status"
    return when (me.primaryRole) {
        "GRAND_MASTER" -> "grand_master"
        "MASTER" -> if (me.activeMasterDojoId != null) "master" else "account_status"
        "SENIOR" -> if (me.activeSeniorDojoId != null) "senior" else "account_status"
        "STUDENT" -> if (me.studentProfileId != null) "student" else "account_status"
        else -> "account_status"
    }
}

/** Static non-PII Shorin Ryu belt reference used ONLY for offline public display. */
val publicReferenceBelts: List<BeltLevelDto> = listOf(
    BeltLevelDto("ref-1", 1, "10th & 9th Kyu", "White Belt", "Shiro Obi", "#FFFFFF", "#121212", 3, "Junbi Undo, basic stances (Zenkutsu / Shiko), balance, and etiquette."),
    BeltLevelDto("ref-2", 2, "8th Kyu", "Yellow Belt", "Kiiro Obi", "#FACC15", "#121212", 3, "Fukyugata Ichi, Gedan Barai, Jodan Uke, front kick."),
    BeltLevelDto("ref-3", 3, "7th Kyu", "Orange Belt", "Daidaiiro Obi", "#FB923C", "#FFFFFF", 4, "Fukyugata Ni, Neko Ashi Dachi, five-step partner drills."),
    BeltLevelDto("ref-4", 4, "6th Kyu", "Green Belt", "Midori Obi", "#16A34A", "#FFFFFF", 4, "Pinan Shodan, side kicks, defensive evasion, basic kumite."),
    BeltLevelDto("ref-5", 5, "5th Kyu", "Blue Belt", "Aoiro Obi", "#2563EB", "#FFFFFF", 5, "Pinan Nidan, fluid combinations, sweeping blocks, rhythm."),
    BeltLevelDto("ref-6", 6, "4th Kyu", "Purple Belt", "Murasakiiro Obi", "#9333EA", "#FFFFFF", 6, "Pinan Sandan, counter offense, close-quarter strikes, breathing."),
    BeltLevelDto("ref-7", 7, "3rd–1st Kyu", "Brown Belt", "Chairo Obi", "#854D0E", "#FFFFFF", 9, "Pinan Yondan/Godan, Naihanchi Shodan, advanced Bunkai applications."),
    BeltLevelDto("ref-8", 8, "1st Dan (Shodan)", "Black Belt", "Kuro Obi", "#121212", "#C8A951", 12, "Passai Dai, Kusanku, Kobudo fundamentals, leadership & Shorin Ryu tradition."),
)

val dojoKunPrecepts: List<String> = listOf(
    "Seek perfection of character (人格完成に努むること)",
    "Be faithful and sincere (誠の道を守ること)",
    "Endeavor to excel and persevere (努力の精神を養うこと)",
    "Respect etiquette and seniors (礼儀を重んずること)",
    "Refrain from violent behavior (血気の勇を戒むること)",
)

@Singleton
class KomsRepository @Inject constructor(
    @ApplicationContext private val context: Context,
    val api: KomsApiService,
    private val authClient: SupabaseAuthClient,
    private val sessionStore: SecureSessionStore,
    private val dao: KomsDao,
) {
    val cachedDojos: Flow<List<CachedDojoEntity>> = dao.observeDojos()
    val cachedBelts: Flow<List<CachedBeltLevelEntity>> = dao.observeBelts()
    val pendingAttendance: Flow<List<PendingAttendanceEntity>> = dao.observePendingAttendance()

    fun hasStoredSession(): Boolean = !sessionStore.getAccessToken().isNullOrBlank()

    suspend fun restoreSession(): Result<MeResponse> = runCatching {
        if (!hasStoredSession()) throw IllegalStateException("No session stored.")
        api.getMe()
    }

    suspend fun signIn(email: String, password: String): Result<MeResponse> {
        val sessionRes = authClient.signIn(email, password)
        val session = sessionRes.getOrElse { return Result.failure(it) }
        sessionStore.saveSession(session.accessToken, session.refreshToken, email)
        return runCatching { api.getMe() }.onFailure { sessionStore.clear() }
    }

    suspend fun sendPasswordReset(email: String): Result<Unit> = authClient.sendPasswordReset(email)

    suspend fun signOut() {
        sessionStore.getAccessToken()?.let { authClient.signOut(it) }
        sessionStore.clear()
        dao.clearPendingAttendance()
    }

    suspend fun loadPublicHome(): Result<PublicHomeResponse> = runCatching { api.getPublicHome() }

    suspend fun refreshPublicDojos(): Result<List<DojoDto>> = runCatching {
        val list = api.getPublicDojos()
        dao.upsertDojos(
            list.map {
                CachedDojoEntity(
                    id = it.id,
                    code = it.code,
                    name = it.name,
                    address = it.address,
                    city = it.city,
                    phone = it.phone.orEmpty(),
                    description = it.description,
                    trainingDays = it.trainingDays,
                    trainingTime = it.trainingTime,
                )
            },
        )
        list
    }

    suspend fun refreshTrainingLevels(): Result<List<BeltLevelDto>> = runCatching {
        val list = api.getTrainingLevels()
        dao.upsertBelts(
            list.map {
                CachedBeltLevelEntity(
                    id = it.id,
                    rankOrder = it.rankOrder,
                    kyuDanLabel = it.kyuDanLabel,
                    beltName = it.beltName,
                    colorHex = it.colorHex,
                    textColorHex = it.textColorHex,
                    syllabusSummary = it.syllabusSummary,
                )
            },
        )
        list
    }

    suspend fun submitStudentApplication(req: StudentAppRequest) = runCatching {
        api.submitStudentApplication(req)
    }

    /** Queues an idempotent attendance mark in Room and schedules WorkManager sync. */
    suspend fun queueOfflineAttendance(
        sessionId: String,
        studentId: String,
        status: String,
        roleScope: String,
        notes: String? = null,
    ) {
        dao.enqueueAttendance(
            PendingAttendanceEntity(
                idempotencyKey = UUID.randomUUID().toString(),
                sessionId = sessionId,
                studentId = studentId,
                status = status,
                notes = notes,
                roleScope = roleScope,
                createdAtEpochMs = System.currentTimeMillis(),
            ),
        )
        AttendanceSyncWorker.schedule(context)
    }
}
