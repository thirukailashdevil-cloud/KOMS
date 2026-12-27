package com.koms.app.feature.grandmaster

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
import androidx.compose.material.icons.filled.Apartment
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.HowToReg
import androidx.compose.material.icons.filled.PendingActions
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedButton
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
import com.koms.app.core.designsystem.KomsErrorBanner
import com.koms.app.core.designsystem.KomsKpiCard
import com.koms.app.core.designsystem.KomsStatusChip
import com.koms.app.core.designsystem.KomsTopBar
import com.koms.app.core.designsystem.formatInrPaise
import com.koms.app.core.network.DojoDto
import com.koms.app.core.network.GrandMasterDashboardDto
import com.koms.app.core.network.MasterApplicationDto
import com.koms.app.core.network.MeResponse
import com.koms.app.core.network.StudentListItemDto
import com.koms.app.data.KomsRepository
import kotlinx.coroutines.launch

@Composable
fun GrandMasterPortalShell(
    me: MeResponse,
    repository: KomsRepository,
    onSignOut: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var tab by remember { mutableIntStateOf(0) }
    var dashboard by remember { mutableStateOf<GrandMasterDashboardDto?>(null) }
    var dojos by remember { mutableStateOf<List<DojoDto>>(emptyList()) }
    var masterApps by remember { mutableStateOf<List<MasterApplicationDto>>(emptyList()) }
    var students by remember { mutableStateOf<List<StudentListItemDto>>(emptyList()) }
    var error by remember { mutableStateOf<String?>(null) }

    fun reload() {
        scope.launch {
            error = null
            runCatching { dashboard = repository.api.getGmDashboard() }
                .onFailure { error = it.message }
            runCatching { dojos = repository.api.getGmDojos() }
            runCatching { masterApps = repository.api.getGmMasterApplications() }
            runCatching { students = repository.api.getGmStudents() }
        }
    }

    LaunchedEffect(Unit) { reload() }

    Scaffold(
        topBar = {
            KomsTopBar(
                title = "Grand Master Portal",
                subtitle = me.fullName,
                onSignOut = onSignOut,
            )
        },
        bottomBar = {
            NavigationBar(containerColor = KomsColors.NearBlack) {
                listOf(
                    Triple(0, "Overview", Icons.Default.Dashboard),
                    Triple(1, "Dojos", Icons.Default.Apartment),
                    Triple(2, "Approvals", Icons.Default.HowToReg),
                    Triple(3, "Students", Icons.Default.Group),
                ).forEach { (idx, label, icon) ->
                    NavigationBarItem(
                        selected = tab == idx,
                        onClick = { tab = idx },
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
                Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
                    KomsErrorBanner(error!!)
                }
            }
            when (tab) {
                0 -> GmOverviewTab(dashboard)
                1 -> GmDojosTab(
                    dojos = dojos,
                    onApprove = { id -> scope.launch { runCatching { repository.api.approveDojo(id) }; reload() } },
                    onReject = { id -> scope.launch { runCatching { repository.api.rejectDojo(id) }; reload() } },
                )
                2 -> GmApprovalsTab(
                    apps = masterApps,
                    onApprove = { id -> scope.launch { runCatching { repository.api.approveMasterApp(id) }; reload() } },
                    onReject = { id -> scope.launch { runCatching { repository.api.rejectMasterApp(id) }; reload() } },
                )
                3 -> GmStudentsTab(students)
            }
        }
    }
}

@Composable
private fun GmOverviewTab(dashboard: GrandMasterDashboardDto?) {
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Organisation Governance", style = MaterialTheme.typography.headlineSmall)
            Text(
                "Aggregates shown by default. Individual student drill-downs are audited.",
                style = MaterialTheme.typography.bodyMedium,
                color = KomsColors.MutedText,
            )
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                KomsKpiCard("Active Dojos", "${dashboard?.activeDojos ?: 0}", Icons.Default.Apartment, Modifier.weight(1f))
                KomsKpiCard("Total Students", "${dashboard?.totalStudents ?: 0}", Icons.Default.Group, Modifier.weight(1f))
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                KomsKpiCard("Pending Approvals", "${dashboard?.pendingApprovals ?: 0}", Icons.Default.PendingActions, Modifier.weight(1f), accent = KomsColors.Gold)
                KomsKpiCard("Fees Collected", formatInrPaise(dashboard?.feeSummary?.collectedPaise ?: 0L), Icons.Default.Payments, Modifier.weight(1f))
            }
        }
        item {
            KomsCard {
                Column {
                    Text("Network Fee Overview (Admin Tracking Only)", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(6.dp))
                    Text("Total Billed: ${formatInrPaise(dashboard?.feeSummary?.totalPaise ?: 0L)}")
                    Text("Pending Balance: ${formatInrPaise(dashboard?.feeSummary?.pendingPaise ?: 0L)}", color = KomsColors.Crimson)
                }
            }
        }
    }
}

@Composable
private fun GmDojosTab(
    dojos: List<DojoDto>,
    onApprove: (String) -> Unit,
    onReject: (String) -> Unit,
) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { Text("Dojo Management", style = MaterialTheme.typography.headlineSmall) }
        if (dojos.isEmpty()) {
            item { KomsEmptyState("No dojos found", "Pending and approved dojos will appear here.") }
        } else {
            items(dojos) { d ->
                KomsCard {
                    Column {
                        Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                            Text(d.name, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                            KomsStatusChip(d.status)
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(d.address, style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
                        if (d.status == "PENDING") {
                            Spacer(Modifier.height(10.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = { onApprove(d.id) },
                                    colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Success),
                                    modifier = Modifier.weight(1f),
                                ) { Text("Approve") }
                                OutlinedButton(onClick = { onReject(d.id) }, modifier = Modifier.weight(1f)) {
                                    Text("Reject", color = KomsColors.Crimson)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun GmApprovalsTab(
    apps: List<MasterApplicationDto>,
    onApprove: (String) -> Unit,
    onReject: (String) -> Unit,
) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { Text("Master Applications", style = MaterialTheme.typography.headlineSmall) }
        if (apps.isEmpty()) {
            item { KomsEmptyState("No master applications", "All pending instructor requests are reviewed here.") }
        } else {
            items(apps) { app ->
                KomsCard {
                    Column {
                        Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                            Text(app.fullName, style = MaterialTheme.typography.titleMedium)
                            KomsStatusChip(app.status)
                        }
                        Text("${app.yearsExperience} yrs experience · ${app.phone}", style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
                        if (app.status == "PENDING") {
                            Spacer(Modifier.height(10.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = { onApprove(app.id) },
                                    colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Crimson),
                                    modifier = Modifier.weight(1f),
                                ) { Text("Approve") }
                                OutlinedButton(onClick = { onReject(app.id) }, modifier = Modifier.weight(1f)) {
                                    Text("Reject")
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun GmStudentsTab(students: List<StudentListItemDto>) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Text("Organisation Student Directory", style = MaterialTheme.typography.headlineSmall)
            Text("Sensitive drill-downs record an immutable audit log entry.", style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
        }
        if (students.isEmpty()) {
            item { KomsEmptyState("No students registered", "Approved students across all dojos appear here.") }
        } else {
            items(students) { s ->
                KomsCard {
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.weight(1f)) {
                            Text(s.user?.fullName ?: s.memberId, style = MaterialTheme.typography.titleMedium)
                            Text("${s.memberId} · ${s.currentBelt?.beltName ?: "Unranked"}", style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
                        }
                        KomsStatusChip(s.status)
                    }
                }
            }
        }
    }
}
