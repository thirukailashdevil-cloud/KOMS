package com.koms.app.core.network

import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path

interface KomsApiService {
    @GET("me")
    suspend fun getMe(): MeResponse

    // Public / Common
    @GET("public/home")
    suspend fun getPublicHome(): PublicHomeResponse

    @GET("public/dojos")
    suspend fun getPublicDojos(): List<DojoDto>

    @GET("public/events")
    suspend fun getPublicEvents(): List<EventDto>

    @GET("public/training-levels")
    suspend fun getTrainingLevels(): List<BeltLevelDto>

    @POST("applications/students")
    suspend fun submitStudentApplication(@Body body: StudentAppRequest): StudentApplicationDto

    // Grand Master
    @GET("grand-master/dashboard")
    suspend fun getGmDashboard(): GrandMasterDashboardDto

    @GET("grand-master/dojos")
    suspend fun getGmDojos(): List<DojoDto>

    @POST("grand-master/dojos/{dojoId}/approve")
    suspend fun approveDojo(@Path("dojoId") dojoId: String): DojoDto

    @POST("grand-master/dojos/{dojoId}/reject")
    suspend fun rejectDojo(@Path("dojoId") dojoId: String): DojoDto

    @POST("grand-master/dojos/{dojoId}/status")
    suspend fun updateDojoStatus(
        @Path("dojoId") dojoId: String,
        @Body body: UpdateDojoStatusRequest,
    ): DojoDto

    @GET("grand-master/master-applications")
    suspend fun getGmMasterApplications(): List<MasterApplicationDto>

    @POST("grand-master/master-applications/{id}/approve")
    suspend fun approveMasterApp(@Path("id") id: String): MasterApplicationDto

    @POST("grand-master/master-applications/{id}/reject")
    suspend fun rejectMasterApp(@Path("id") id: String): MasterApplicationDto

    @GET("grand-master/students")
    suspend fun getGmStudents(): List<StudentListItemDto>

    @GET("grand-master/seniors")
    suspend fun getGmSeniors(): List<SeniorAssignmentDto>

    // Master / Sensei (dojo-scoped on server)
    @GET("master/dashboard")
    suspend fun getMasterDashboard(): MasterDashboardDto

    @GET("master/students")
    suspend fun getMasterStudents(): List<StudentListItemDto>

    @GET("master/applications")
    suspend fun getMasterApplications(): List<StudentApplicationDto>

    @POST("master/applications/{id}/approve")
    suspend fun approveStudentApp(@Path("id") id: String): StudentApplicationDto

    @POST("master/applications/{id}/reject")
    suspend fun rejectStudentApp(@Path("id") id: String): StudentApplicationDto

    @GET("master/attendance")
    suspend fun getMasterAttendance(): List<AttendanceSessionDto>

    @POST("master/attendance/sessions")
    suspend fun createSession(@Body body: CreateSessionRequest): AttendanceSessionDto

    @POST("master/attendance/sessions/{sessionId}/records")
    suspend fun recordMasterAttendance(
        @Path("sessionId") sessionId: String,
        @Body body: RecordAttendanceRequest,
        @Header("Idempotency-Key") idempotencyKey: String? = null,
    ): List<Map<String, String>>

    @POST("master/attendance/qr-scan")
    suspend fun scanMasterQr(@Body body: QrScanRequest): Map<String, String>

    @GET("master/fees")
    suspend fun getMasterFees(): List<FeeRecordDto>

    @POST("master/fees/records")
    suspend fun createMasterFee(@Body body: CreateFeeRequest): FeeRecordDto

    @GET("master/seniors")
    suspend fun getMasterSeniors(): List<SeniorAssignmentDto>

    @PATCH("master/seniors/{assignmentId}/permissions")
    suspend fun updateSeniorPermissions(
        @Path("assignmentId") assignmentId: String,
        @Body body: UpdatePermissionsRequest,
    ): SeniorAssignmentDto

    @DELETE("master/seniors/{assignmentId}")
    suspend fun revokeSenior(@Path("assignmentId") assignmentId: String)

    // Senior (delegated, zero-default)
    @GET("senior/dashboard")
    suspend fun getSeniorDashboard(): SeniorDashboardDto

    @GET("senior/students")
    suspend fun getSeniorStudents(): List<StudentListItemDto>

    @GET("senior/attendance")
    suspend fun getSeniorAttendance(): List<AttendanceSessionDto>

    @POST("senior/attendance/sessions/{sessionId}/records")
    suspend fun recordSeniorAttendance(
        @Path("sessionId") sessionId: String,
        @Body body: RecordAttendanceRequest,
    ): List<Map<String, String>>

    @POST("senior/attendance/qr-scan")
    suspend fun scanSeniorQr(@Body body: QrScanRequest): Map<String, String>

    // Student (self-only — never accepts student_id)
    @GET("student/dashboard")
    suspend fun getStudentDashboard(): StudentDashboardDto

    @GET("student/fees")
    suspend fun getStudentFees(): List<FeeRecordDto>

    @GET("student/announcements")
    suspend fun getStudentAnnouncements(): List<AnnouncementDto>

    @GET("student/events")
    suspend fun getStudentEvents(): List<EventDto>

    @GET("student/pass")
    suspend fun getStudentPass(): QrPassResponse

    @GET("common/notifications")
    suspend fun getNotifications(): List<NotificationDto>
}
