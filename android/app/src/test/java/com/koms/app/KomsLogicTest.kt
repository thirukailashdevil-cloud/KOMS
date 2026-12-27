package com.koms.app

import com.koms.app.core.designsystem.formatInrPaise
import com.koms.app.core.network.MeResponse
import com.koms.app.data.hasSeniorPermission
import com.koms.app.data.resolvePortalDestination
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class KomsLogicTest {

    @Test
    fun formatInrPaise_isExactWithIndianGrouping() {
        assertEquals("₹0", formatInrPaise(0L))
        assertEquals("₹1,000", formatInrPaise(100_000L))
        assertEquals("₹12,34,567.50", formatInrPaise(123_456_750L))
        assertEquals("₹3,000.05", formatInrPaise(300_005L))
    }

    @Test
    fun seniorZeroPermissions_hasNoAccess() {
        assertFalse(hasSeniorPermission(emptyList(), "STUDENT_VIEW"))
        assertFalse(hasSeniorPermission(emptyList(), "ATTENDANCE_MARK"))
    }

    @Test
    fun seniorAttendanceMark_onlyAllowsAttendanceMark() {
        val perms = listOf("ATTENDANCE_MARK")
        assertTrue(hasSeniorPermission(perms, "ATTENDANCE_MARK"))
        assertFalse(hasSeniorPermission(perms, "STUDENT_VIEW"))
        assertFalse(hasSeniorPermission(perms, "FEE_VIEW"))
    }

    @Test
    fun resolvePortalDestination_blocksNonActiveAccounts() {
        val pending = MeResponse(
            userId = "u1",
            email = "a@b.com",
            fullName = "Test",
            accountStatus = "PENDING_APPROVAL",
            primaryRole = "STUDENT",
            studentProfileId = "s1",
        )
        assertEquals("account_status", resolvePortalDestination(pending))
    }

    @Test
    fun resolvePortalDestination_routesActiveRolesCorrectly() {
        val gm = MeResponse("u1", "gm@koms", "GM", "ACTIVE", primaryRole = "GRAND_MASTER")
        assertEquals("grand_master", resolvePortalDestination(gm))

        val master = MeResponse("u2", "m@koms", "M", "ACTIVE", primaryRole = "MASTER", activeMasterDojoId = "d1")
        assertEquals("master", resolvePortalDestination(master))

        val senior = MeResponse("u3", "s@koms", "S", "ACTIVE", primaryRole = "SENIOR", activeSeniorDojoId = "d1")
        assertEquals("senior", resolvePortalDestination(senior))

        val student = MeResponse("u4", "st@koms", "ST", "ACTIVE", primaryRole = "STUDENT", studentProfileId = "sp1")
        assertEquals("student", resolvePortalDestination(student))

        val masterNoDojo = MeResponse("u5", "m2@koms", "M2", "ACTIVE", primaryRole = "MASTER", activeMasterDojoId = null)
        assertEquals("account_status", resolvePortalDestination(masterNoDojo))
    }
}
