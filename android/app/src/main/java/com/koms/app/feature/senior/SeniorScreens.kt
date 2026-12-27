package com.koms.app.feature.senior

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.QrCodeScanner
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.koms.app.core.designsystem.KomsCard
import com.koms.app.core.designsystem.KomsColors
import com.koms.app.core.designsystem.KomsEmptyState
import com.koms.app.core.designsystem.KomsStatusChip
import com.koms.app.core.designsystem.KomsTopBar
import com.koms.app.core.network.MeResponse
import com.koms.app.core.network.QrScanRequest
import com.koms.app.core.network.StudentListItemDto
import com.koms.app.data.KomsRepository
import com.koms.app.data.hasSeniorPermission
import com.koms.app.feature.master.QrScannerTab
import kotlinx.coroutines.launch

/**
 * Delegated Senior Workspace.
 * Zero permissions by default — modules appear ONLY when explicitly granted by the dojo Master
 * AND every endpoint is independently enforced on the backend API and PostgreSQL RLS.
 */
@Composable
fun SeniorPortalShell(
    me: MeResponse,
    repository: KomsRepository,
    onSignOut: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val canViewStudents = hasSeniorPermission(me.seniorPermissions, "STUDENT_VIEW")
    val canMarkAttendance = hasSeniorPermission(me.seniorPermissions, "ATTENDANCE_MARK")

    var tab by remember { mutableIntStateOf(0) }
    var students by remember { mutableStateOf<List<StudentListItemDto>>(emptyList()) }
    var scanStatus by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(canViewStudents) {
        if (canViewStudents) {
            runCatching { students = repository.api.getSeniorStudents() }
        }
    }

    Scaffold(
        topBar = {
            KomsTopBar(
                title = "Senior Workspace",
                subtitle = "Delegated Access · ${me.fullName}",
                onSignOut = onSignOut,
            )
        },
        bottomBar = {
            if (canViewStudents || canMarkAttendance) {
                NavigationBar(containerColor = KomsColors.NearBlack) {
                    NavigationBarItem(
                        selected = tab == 0,
                        onClick = { tab = 0 },
                        icon = { Icon(Icons.Default.Dashboard, contentDescription = "Permissions") },
                        label = { Text("Access") },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = KomsColors.NearBlack,
                            selectedTextColor = KomsColors.Gold,
                            indicatorColor = KomsColors.Gold,
                            unselectedIconColor = KomsColors.White.copy(alpha = 0.72f),
                            unselectedTextColor = KomsColors.White.copy(alpha = 0.72f),
                        ),
                    )
                    if (canViewStudents) {
                        NavigationBarItem(
                            selected = tab == 1,
                            onClick = { tab = 1 },
                            icon = { Icon(Icons.Default.Group, contentDescription = "Students") },
                            label = { Text("Students") },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = KomsColors.NearBlack,
                                selectedTextColor = KomsColors.Gold,
                                indicatorColor = KomsColors.Gold,
                                unselectedIconColor = KomsColors.White.copy(alpha = 0.72f),
                                unselectedTextColor = KomsColors.White.copy(alpha = 0.72f),
                            ),
                        )
                    }
                    if (canMarkAttendance) {
                        NavigationBarItem(
                            selected = tab == 2,
                            onClick = { tab = 2 },
                            icon = { Icon(Icons.Default.QrCodeScanner, contentDescription = "Scan QR") },
                            label = { Text("Scan QR") },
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
            }
        },
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            when (tab) {
                0 -> LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    item {
                        Text("Your Granted Permissions", style = MaterialTheme.typography.headlineSmall)
                    }
                    if (me.seniorPermissions.isEmpty()) {
                        item {
                            KomsEmptyState(
                                title = "No permissions granted yet",
                                message = "Senior accounts start with zero privileges. Ask your dojo Master to delegate specific modules.",
                                icon = Icons.Default.Lock,
                            )
                        }
                    } else {
                        item {
                            KomsCard {
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    me.seniorPermissions.forEach { perm ->
                                        KomsStatusChip(perm)
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        "Fees, approvals, exports, and grading promotions are restricted to your Master.",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = KomsColors.MutedText,
                                    )
                                }
                            }
                        }
                    }
                }
                1 -> LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    item { Text("Dojo Roster (Read-Only)", style = MaterialTheme.typography.headlineSmall) }
                    items(students) { s ->
                        KomsCard {
                            Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                Column {
                                    Text(s.user?.fullName ?: s.memberId, style = MaterialTheme.typography.titleMedium)
                                    Text(s.memberId, style = MaterialTheme.typography.labelSmall, color = KomsColors.MutedText)
                                }
                                KomsStatusChip(s.status)
                            }
                        }
                    }
                }
                2 -> QrScannerTab(
                    scanStatus = scanStatus,
                    onQrDetected = { token ->
                        scanStatus = "Verifying pass with server…"
                        scope.launch {
                            runCatching { repository.api.scanSeniorQr(QrScanRequest("active-session", token)) }
                                .onSuccess { scanStatus = "Attendance recorded!" }
                                .onFailure { scanStatus = "Rejected: ${it.message}" }
                        }
                    },
                )
            }
        }
    }
}
