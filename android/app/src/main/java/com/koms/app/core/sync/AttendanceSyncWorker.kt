package com.koms.app.core.sync

import android.content.Context
import androidx.hilt.work.HiltWorker
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.koms.app.core.database.KomsDao
import com.koms.app.core.network.AttendanceEntryRequest
import com.koms.app.core.network.KomsApiService
import com.koms.app.core.network.RecordAttendanceRequest
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import java.util.concurrent.TimeUnit

/**
 * Safely retries queued idempotent attendance records once network returns.
 * Never retries non-idempotent mutations or privileged approvals.
 */
@HiltWorker
class AttendanceSyncWorker @AssistedInject constructor(
    @Assisted appContext: Context,
    @Assisted params: WorkerParameters,
    private val dao: KomsDao,
    private val api: KomsApiService,
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val pending = dao.getPendingAttendance()
        if (pending.isEmpty()) return Result.success()

        var anyFailed = false
        for (item in pending) {
            try {
                val payload = RecordAttendanceRequest(
                    entries = listOf(
                        AttendanceEntryRequest(
                            studentId = item.studentId,
                            status = item.status,
                            notes = item.notes,
                            idempotencyKey = item.idempotencyKey,
                        ),
                    ),
                )
                if (item.roleScope == "SENIOR") {
                    api.recordSeniorAttendance(item.sessionId, payload)
                } else {
                    api.recordMasterAttendance(item.sessionId, payload, item.idempotencyKey)
                }
                dao.deletePendingAttendance(item.idempotencyKey)
            } catch (_: Exception) {
                anyFailed = true
            }
        }
        return if (anyFailed) Result.retry() else Result.success()
    }

    companion object {
        private const val UNIQUE_NAME = "koms_attendance_sync"

        fun schedule(context: Context) {
            val req = OneTimeWorkRequestBuilder<AttendanceSyncWorker>()
                .setConstraints(
                    Constraints.Builder()
                        .setRequiredNetworkType(NetworkType.CONNECTED)
                        .build(),
                )
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(context)
                .enqueueUniqueWork(UNIQUE_NAME, ExistingWorkPolicy.KEEP, req)
        }
    }
}
