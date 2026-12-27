package com.koms.app.feature.student

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.MilitaryTech
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.unit.dp
import com.koms.app.core.designsystem.KomsBeltRibbon
import com.koms.app.core.designsystem.KomsCard
import com.koms.app.core.designsystem.KomsColors
import com.koms.app.core.designsystem.KomsEmptyState
import com.koms.app.core.designsystem.KomsErrorBanner
import com.koms.app.core.designsystem.KomsKpiCard
import com.koms.app.core.designsystem.KomsStatusChip
import com.koms.app.core.designsystem.KomsTopBar
import com.koms.app.core.designsystem.formatInrPaise
import com.koms.app.core.network.AnnouncementDto
import com.koms.app.core.network.FeeRecordDto
import com.koms.app.core.network.MeResponse
import com.koms.app.core.network.QrPassResponse
import com.koms.app.core.network.StudentDashboardDto
import com.koms.app.core.qr.generateQrBitmap
import com.koms.app.data.KomsRepository
import com.koms.app.data.publicReferenceBelts
import kotlinx.coroutines.launch

/**
 * STRICT SELF-ONLY STUDENT PORTAL.
 * Contains NO student switcher; server derives student_id solely from authenticated JWT.
 */
@Composable
fun StudentPortalShell(
    me: MeResponse,
    repository: KomsRepository,
    onSignOut: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var tab by remember { mutableIntStateOf(0) }
    var dashboard by remember { mutableStateOf<StudentDashboardDto?>(null) }
    var fees by remember { mutableStateOf<List<FeeRecordDto>>(emptyList()) }
    var announcements by remember { mutableStateOf<List<AnnouncementDto>>(emptyList()) }
    var qrPass by remember { mutableStateOf<QrPassResponse?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun refreshPass() {
        scope.launch {
            runCatching { qrPass = repository.api.getStudentPass() }
                .onFailure { error = it.message }
        }
    }

    LaunchedEffect(Unit) {
        runCatching { dashboard = repository.api.getStudentDashboard() }.onFailure { error = it.message }
        runCatching { fees = repository.api.getStudentFees() }
        runCatching { announcements = repository.api.getStudentAnnouncements() }
    }

    Scaffold(
        topBar = {
            KomsTopBar(
                title = "Student Portal",
                subtitle = me.fullName,
                onSignOut = onSignOut,
            )
        },
        bottomBar = {
            NavigationBar(containerColor = KomsColors.NearBlack) {
                listOf(
                    Triple(0, "Home", Icons.Default.Dashboard),
                    Triple(1, "Belt", Icons.Default.MilitaryTech),
                    Triple(2, "Fees", Icons.Default.Payments),
                    Triple(3, "QR Pass", Icons.Default.QrCode2),
                    Triple(4, "Notices", Icons.Default.Notifications),
                ).forEach { (idx, label, icon) ->
                    NavigationBarItem(
                        selected = tab == idx,
                        onClick = {
                            tab = idx
                            if (idx == 3 && qrPass == null) refreshPass()
                        },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = KomsColors.NearBlack,
                            selectedTextColor = KomsColors.Gold,
                            indicatorColor = KomsColors.Gold,
                            unselectedIconColor = KomsColors.White.copy(alpha = 0.72f),
                            unselectedTextColor = KomsColors.White.copy(alpha = 0.72f),
                        ),
                    )
                }
            }
        },
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            if (error != null) {
                Column(Modifier.padding(16.dp)) { KomsErrorBanner(error!!) }
            }
            when (tab) {
                0 -> StudentDashboardTab(dashboard)
                1 -> StudentBeltTab(dashboard)
                2 -> StudentFeesTab(fees)
                3 -> StudentQrPassTab(qrPass, onRefresh = ::refreshPass)
                4 -> StudentNoticesTab(announcements)
            }
        }
    }
}

@Composable
private fun StudentDashboardTab(dashboard: StudentDashboardDto?) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                KomsKpiCard("Attendance", "${dashboard?.attendancePercent ?: 0}%", Icons.Default.CalendarMonth, Modifier.weight(1f))
                KomsKpiCard("Pending Fee", formatInrPaise(dashboard?.pendingFeePaise ?: 0L), Icons.Default.Payments, Modifier.weight(1f), accent = KomsColors.Gold)
            }
        }
        item {
            KomsCard {
                Column {
                    Text("My Profile Summary", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(6.dp))
                    Text("Member ID: ${dashboard?.profile?.memberId ?: "Assigned on approval"}")
                    Text("Current Rank: ${dashboard?.profile?.currentBelt?.beltName ?: "White Belt"}")
                    Text("Sessions Recorded: ${dashboard?.totalSessions ?: 0}")
                }
            }
        }
    }
}

@Composable
private fun StudentBeltTab(dashboard: StudentDashboardDto?) {
    val current = dashboard?.profile?.currentBelt
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { Text("Belt Progress & Syllabus", style = MaterialTheme.typography.headlineSmall) }
        if (current != null) {
            item {
                KomsBeltRibbon(
                    kyuDanLabel = "CURRENT · ${current.kyuDanLabel}",
                    beltName = current.beltName,
                    colorHex = current.colorHex,
                    textColorHex = current.textColorHex,
                    summary = current.syllabusSummary,
                )
            }
        }
        items(publicReferenceBelts) { b ->
            KomsBeltRibbon(b.kyuDanLabel, b.beltName, b.colorHex, b.textColorHex, b.syllabusSummary)
        }
    }
}

@Composable
private fun StudentFeesTab(fees: List<FeeRecordDto>) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Text("My Fee Status & History", style = MaterialTheme.typography.headlineSmall)
            Text("Administrative records only. Fees are collected at the dojo.", style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
        }
        if (fees.isEmpty()) {
            item { KomsEmptyState("No fee records yet", "Fee status updates recorded by your Master will appear here.") }
        } else {
            items(fees) { f ->
                KomsCard {
                    Column {
                        Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                            Text(f.label, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                            KomsStatusChip(f.status)
                        }
                        Text("Amount: ${formatInrPaise(f.amountPaise)} · Paid: ${formatInrPaise(f.paidAmountPaise)}")
                        Text("Due: ${f.dueDate}", style = MaterialTheme.typography.labelSmall, color = KomsColors.MutedText)
                        if (!f.receiptNo.isNullOrBlank()) {
                            Text("Receipt: ${f.receiptNo}", style = MaterialTheme.typography.labelSmall, color = KomsColors.Gold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentQrPassTab(qrPass: QrPassResponse?, onRefresh: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("My Signed Attendance QR Pass", style = MaterialTheme.typography.headlineSmall)
        Text(
            "Short-lived server-signed token (120s expiry, single-use nonce). Show to your Master or authorised Senior.",
            style = MaterialTheme.typography.bodyMedium,
            color = KomsColors.MutedText,
        )
        KomsCard {
            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                val bitmap = remember(qrPass?.token) { qrPass?.token?.let { generateQrBitmap(it, 620) } }
                if (bitmap != null) {
                    Image(
                        bitmap = bitmap.asImageBitmap(),
                        contentDescription = "Signed KOMS QR Pass",
                        modifier = Modifier.size(240.dp),
                    )
                    Spacer(Modifier.height(8.dp))
                    Text("Expires: ${qrPass?.expiresAt.orEmpty()}", style = MaterialTheme.typography.labelSmall, color = KomsColors.MutedText)
                } else {
                    Text("Tap refresh to generate a short-lived signed QR pass.", color = KomsColors.MutedText)
                }
            }
        }
        Button(
            onClick = onRefresh,
            colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Crimson),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Icon(Icons.Default.Refresh, contentDescription = null)
            Text("  Generate Fresh Pass")
        }
    }
}

@Composable
private fun StudentNoticesTab(announcements: List<AnnouncementDto>) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item { Text("Announcements", style = MaterialTheme.typography.headlineSmall) }
        if (announcements.isEmpty()) {
            item { KomsEmptyState("No announcements", "Organisation and dojo updates appear here.") }
        } else {
            items(announcements) { a ->
                KomsCard {
                    Column {
                        Text(a.category, style = MaterialTheme.typography.labelSmall, color = KomsColors.Crimson)
                        Text(a.title, style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(4.dp))
                        Text(a.body, style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
                    }
                }
            }
        }
    }
}
