package com.koms.app.core.network

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class MeResponse(
    val userId: String,
    val email: String,
    val fullName: String,
    val accountStatus: String,
    val primaryRole: String? = null,
    val roles: List<String> = emptyList(),
    val activeMasterDojoId: String? = null,
    val activeSeniorDojoId: String? = null,
    val seniorPermissions: List<String> = emptyList(),
    val studentProfileId: String? = null,
    val studentDojoId: String? = null,
)

@Serializable
data class DojoDto(
    val id: String,
    val code: String,
    val name: String,
    val address: String,
    val city: String = "Chennai",
    val state: String = "Tamil Nadu",
    val phone: String? = null,
    val description: String = "",
    val trainingDays: String = "",
    val trainingTime: String = "",
    val status: String = "ACTIVE",
    val isPublic: Boolean = true,
)

@Serializable
data class BeltLevelDto(
    val id: String,
    val rankOrder: Int,
    val kyuDanLabel: String,
    val beltName: String,
    val japaneseName: String? = null,
    val colorHex: String,
    val textColorHex: String = "#FFFFFF",
    val minTenureMonths: Int = 3,
    val syllabusSummary: String = "",
)

@Serializable
data class EventDto(
    val id: String,
    val title: String,
    val description: String = "",
    val eventDate: String,
    val location: String,
    val eligibility: String = "",
)

@Serializable
data class AnnouncementDto(
    val id: String,
    val title: String,
    val body: String,
    val category: String = "GENERAL",
    val status: String = "PUBLISHED",
    val publishedAt: String? = null,
)

@Serializable
data class OrganisationDto(
    val id: String,
    val name: String,
    val shortName: String = "KOMS",
    val traditionSummary: String = "",
    val dojoKun: List<String> = emptyList(),
)

@Serializable
data class PublicHomeResponse(
    val organisation: OrganisationDto? = null,
    val activeDojosCount: Int = 0,
    val upcomingEvents: List<EventDto> = emptyList(),
    val announcements: List<AnnouncementDto> = emptyList(),
)

@Serializable
data class FeeSummaryDto(
    val totalPaise: Long = 0,
    val collectedPaise: Long = 0,
    val pendingPaise: Long = 0,
)

@Serializable
data class GrandMasterDashboardDto(
    val totalDojos: Int = 0,
    val activeDojos: Int = 0,
    val pendingDojos: Int = 0,
    val totalStudents: Int = 0,
    val pendingApprovals: Int = 0,
    val pendingMasterApps: Int = 0,
    val pendingStudentApps: Int = 0,
    val upcomingTournaments: Int = 0,
    val feeSummary: FeeSummaryDto = FeeSummaryDto(),
)

@Serializable
data class MasterDashboardDto(
    val dojo: DojoDto? = null,
    val totalStudents: Int = 0,
    val pendingStudentRequests: Int = 0,
    val feeSummary: FeeSummaryDto = FeeSummaryDto(),
    val recentAnnouncements: List<AnnouncementDto> = emptyList(),
)

@Serializable
data class SeniorDashboardDto(
    val dojoId: String,
    val grantedPermissions: List<String> = emptyList(),
    val hasAnyPermission: Boolean = false,
)

@Serializable
data class StudentUserBriefDto(
    val fullName: String,
    val email: String? = null,
    val phone: String? = null,
    val accountStatus: String? = null,
)

@Serializable
data class StudentListItemDto(
    val id: String,
    val memberId: String,
    val dojoId: String? = null,
    val status: String = "ACTIVE",
    val user: StudentUserBriefDto? = null,
    val currentBelt: BeltLevelDto? = null,
)

@Serializable
data class StudentApplicationDto(
    val id: String,
    val dojoId: String,
    val fullName: String,
    val email: String,
    val phone: String,
    val status: String,
    val reviewNotes: String? = null,
)

@Serializable
data class MasterApplicationDto(
    val id: String,
    val requestedDojoId: String,
    val fullName: String,
    val phone: String,
    val yearsExperience: Int = 0,
    val status: String,
)

@Serializable
data class AttendanceSessionDto(
    val id: String,
    val dojoId: String,
    val title: String,
    val sessionDate: String,
    val startTime: String,
    val endTime: String,
    val instructorName: String,
)

@Serializable
data class FeeRecordDto(
    val id: String,
    val studentId: String? = null,
    val label: String,
    val amountPaise: Long,
    val paidAmountPaise: Long,
    val dueDate: String,
    val paidDate: String? = null,
    val status: String,
    val receiptNo: String? = null,
)

@Serializable
data class StudentDashboardDto(
    val profile: StudentListItemDto? = null,
    val attendancePercent: Int = 0,
    val totalSessions: Int = 0,
    val pendingFeePaise: Long = 0,
    val announcements: List<AnnouncementDto> = emptyList(),
)

@Serializable
data class QrPassResponse(
    val token: String,
    val expiresAt: String,
)

@Serializable
data class SeniorAssignmentDto(
    val id: String,
    val dojoId: String,
    val isActive: Boolean = true,
    val responsibilities: String = "",
    val seniorUser: StudentUserBriefDto? = null,
    val permissions: List<SeniorPermissionDto> = emptyList(),
)

@Serializable
data class SeniorPermissionDto(
    val permissionKey: String,
)

@Serializable
data class NotificationDto(
    val id: String,
    val title: String,
    val body: String,
    val category: String = "SYSTEM",
    val isRead: Boolean = false,
)

@Serializable
data class StudentAppRequest(
    val dojoId: String,
    val fullName: String,
    val email: String,
    val phone: String,
    val notes: String? = null,
)

@Serializable
data class AttendanceEntryRequest(
    val studentId: String,
    val status: String,
    val notes: String? = null,
    val idempotencyKey: String? = null,
)

@Serializable
data class RecordAttendanceRequest(
    val entries: List<AttendanceEntryRequest>,
)

@Serializable
data class QrScanRequest(
    val sessionId: String,
    val token: String,
)

@Serializable
data class CreateFeeRequest(
    val studentId: String,
    val label: String,
    val amountPaise: Long,
    val paidAmountPaise: Long,
    val dueDate: String,
    val status: String,
    val receiptNo: String? = null,
)

@Serializable
data class UpdatePermissionsRequest(
    val permissions: List<String>,
)

@Serializable
data class CreateSessionRequest(
    val title: String,
    val sessionDate: String,
    val startTime: String,
    val endTime: String,
    val instructorName: String,
)

@Serializable
data class UpdateDojoStatusRequest(
    val status: String,
    val isPublic: Boolean,
)

@Serializable
data class SupabaseAuthSession(
    @SerialName("access_token") val accessToken: String,
    @SerialName("refresh_token") val refreshToken: String,
    val user: SupabaseAuthUser? = null,
)

@Serializable
data class SupabaseAuthUser(
    val id: String,
    val email: String? = null,
)
