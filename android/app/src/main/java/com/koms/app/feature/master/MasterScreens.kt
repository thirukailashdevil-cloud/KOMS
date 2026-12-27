package com.koms.app.feature.master

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.QrCodeScanner
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.koms.app.core.designsystem.KomsCard
import com.koms.app.core.designsystem.KomsColors
import com.koms.app.core.designsystem.KomsEmptyState
import com.koms.app.core.designsystem.KomsErrorBanner
import com.koms.app.core.designsystem.KomsKpiCard
import com.koms.app.core.designsystem.KomsOfflineBanner
import com.koms.app.core.designsystem.KomsStatusChip
import com.koms.app.core.designsystem.KomsTopBar
import com.koms.app.core.designsystem.formatInrPaise
import com.koms.app.core.network.FeeRecordDto
import com.koms.app.core.network.MasterDashboardDto
import com.koms.app.core.network.MeResponse
import com.koms.app.core.network.QrScanRequest
import com.koms.app.core.network.SeniorAssignmentDto
import com.koms.app.core.network.StudentApplicationDto
import com.koms.app.core.network.StudentListItemDto
import com.koms.app.core.network.UpdatePermissionsRequest
import com.koms.app.core.qr.ZxingQrAnalyzer
import com.koms.app.data.KomsRepository
import kotlinx.coroutines.launch
import java.util.concurrent.Executors

private val seniorPermissionKeys = listOf(
    "STUDENT_VIEW",
    "ATTENDANCE_VIEW",
    "ATTENDANCE_MARK",
    "EVENT_VIEW",
    "ANNOUNCEMENT_VIEW",
)

@Composable
fun MasterPortalShell(
    me: MeResponse,
    repository: KomsRepository,
    onSignOut: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var tab by remember { mutableIntStateOf(0) }
    var dashboard by remember { mutableStateOf<MasterDashboardDto?>(null) }
    var students by remember { mutableStateOf<List<StudentListItemDto>>(emptyList()) }
    var apps by remember { mutableStateOf<List<StudentApplicationDto>>(emptyList()) }
    var fees by remember { mutableStateOf<List<FeeRecordDto>>(emptyList()) }
    var seniors by remember { mutableStateOf<List<SeniorAssignmentDto>>(emptyList()) }
    var error by remember { mutableStateOf<String?>(null) }
    var scanStatus by remember { mutableStateOf<String?>(null) }
    val pendingQueue by repository.pendingAttendance.collectAsState(initial = emptyList())

    fun reload() {
        scope.launch {
            error = null
            runCatching { dashboard = repository.api.getMasterDashboard() }.onFailure { error = it.message }
            runCatching { students = repository.api.getMasterStudents() }
            runCatching { apps = repository.api.getMasterApplications() }
            runCatching { fees = repository.api.getMasterFees() }
            runCatching { seniors = repository.api.getMasterSeniors() }
        }
    }

    LaunchedEffect(Unit) { reload() }

    Scaffold(
        topBar = {
            KomsTopBar(
                title = dashboard?.dojo?.name ?: "Master Portal",
                subtitle = "Own-Dojo Scope · ${me.fullName}",
                onSignOut = onSignOut,
            )
        },
        bottomBar = {
            NavigationBar(containerColor = KomsColors.NearBlack) {
                listOf(
                    Triple(0, "Home", Icons.Default.Dashboard),
                    Triple(1, "Students", Icons.Default.Group),
                    Triple(2, "QR Scan", Icons.Default.QrCodeScanner),
                    Triple(3, "Fees", Icons.Default.Payments),
                    Triple(4, "Seniors", Icons.Default.AdminPanelSettings),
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
            if (pendingQueue.isNotEmpty()) KomsOfflineBanner(pendingQueue.size)
            if (error != null) {
                Column(Modifier.padding(16.dp)) { KomsErrorBanner(error!!) }
            }
            when (tab) {
                0 -> MasterHomeTab(dashboard, apps,
                    onApprove = { id -> scope.launch { runCatching { repository.api.approveStudentApp(id) }; reload() } },
                    onReject = { id -> scope.launch { runCatching { repository.api.rejectStudentApp(id) }; reload() } },
                )
                1 -> MasterStudentsTab(students)
                2 -> QrScannerTab(
                    scanStatus = scanStatus,
                    onQrDetected = { token ->
                        scanStatus = "Verifying signed pass with server…"
                        scope.launch {
                            runCatching { repository.api.scanMasterQr(QrScanRequest("active-session", token)) }
                                .onSuccess { scanStatus = "Attendance recorded via verified QR pass!" }
                                .onFailure { scanStatus = "Rejected: ${it.message}" }
                        }
                    },
                )
                3 -> MasterFeesTab(fees)
                4 -> MasterSeniorsTab(
                    seniors = seniors,
                    onTogglePermission = { assignmentId, current, key, enabled ->
                        val next = if (enabled) (current + key).distinct() else current.filterNot { it == key }
                        scope.launch {
                            runCatching { repository.api.updateSeniorPermissions(assignmentId, UpdatePermissionsRequest(next)) }
                            reload()
                        }
                    },
                    onRevoke = { id -> scope.launch { runCatching { repository.api.revokeSenior(id) }; reload() } },
                )
            }
        }
    }
}

@Composable
private fun MasterHomeTab(
    dashboard: MasterDashboardDto?,
    apps: List<StudentApplicationDto>,
    onApprove: (String) -> Unit,
    onReject: (String) -> Unit,
) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                KomsKpiCard("My Students", "${dashboard?.totalStudents ?: 0}", Icons.Default.Group, Modifier.weight(1f))
                KomsKpiCard("Pending Requests", "${dashboard?.pendingStudentRequests ?: 0}", Icons.Default.CheckCircle, Modifier.weight(1f), accent = KomsColors.Gold)
            }
        }
        item {
            KomsCard {
                Column {
                    Text("Dojo Fee Tracking (Status Only — No Payment Gateway)", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(6.dp))
                    Text("Collected: ${formatInrPaise(dashboard?.feeSummary?.collectedPaise ?: 0L)}")
                    Text("Pending: ${formatInrPaise(dashboard?.feeSummary?.pendingPaise ?: 0L)}", color = KomsColors.Crimson)
                }
            }
        }
        item { Text("Pending Student Registration Requests", style = MaterialTheme.typography.headlineSmall) }
        val pending = apps.filter { it.status == "PENDING" }
        if (pending.isEmpty()) {
            item { KomsEmptyState("No pending requests", "New applications for your dojo appear here for approval.") }
        } else {
            items(pending) { app ->
                KomsCard {
                    Column {
                        Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                            Text(app.fullName, style = MaterialTheme.typography.titleMedium)
                            KomsStatusChip(app.status)
                        }
                        Text("${app.email} · ${app.phone}", style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = { onApprove(app.id) },
                                colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Success),
                                modifier = Modifier.weight(1f),
                            ) { Text("Approve") }
                            OutlinedButton(onClick = { onReject(app.id) }, modifier = Modifier.weight(1f)) {
                                Text("Reject", color = KomsColors.Crimson)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MasterStudentsTab(students: List<StudentListItemDto>) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item { Text("My Dojo Students", style = MaterialTheme.typography.headlineSmall) }
        if (students.isEmpty()) {
            item { KomsEmptyState("No students enrolled", "Approve pending student applications to populate your roster.") }
        } else {
            items(students) { s ->
                KomsCard {
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Column {
                            Text(s.user?.fullName ?: s.memberId, style = MaterialTheme.typography.titleMedium)
                            Text("${s.memberId} · ${s.currentBelt?.beltName ?: "White Belt"}", style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
                        }
                        KomsStatusChip(s.status)
                    }
                }
            }
        }
    }
}

@Composable
fun QrScannerTab(
    scanStatus: String?,
    onQrDetected: (String) -> Unit,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED,
        )
    }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        hasCameraPermission = granted
    }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Signed QR Pass Scanner", style = MaterialTheme.typography.headlineSmall)
        Text(
            "Validates server HMAC signature, 120s expiry, single-use nonce, and matching dojo scope.",
            style = MaterialTheme.typography.bodyMedium,
            color = KomsColors.MutedText,
        )
        if (!hasCameraPermission) {
            KomsCard {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Camera permission is required to scan student QR passes.")
                    Button(
                        onClick = { launcher.launch(Manifest.permission.CAMERA) },
                        colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Crimson),
                    ) { Text("Grant Camera Permission") }
                }
            }
        } else {
            Box(modifier = Modifier.fillMaxWidth().height(340.dp)) {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { ctx ->
                        val previewView = PreviewView(ctx)
                        val providerFuture = ProcessCameraProvider.getInstance(ctx)
                        val executor = Executors.newSingleThreadExecutor()
                        providerFuture.addListener({
                            val provider = providerFuture.get()
                            val preview = Preview.Builder().build().also {
                                it.setSurfaceProvider(previewView.surfaceProvider)
                            }
                            val analysis = ImageAnalysis.Builder()
                                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                                .build()
                                .also { it.setAnalyzer(executor, ZxingQrAnalyzer(onQrDetected)) }
                            runCatching {
                                provider.unbindAll()
                                provider.bindToLifecycle(
                                    lifecycleOwner,
                                    CameraSelector.DEFAULT_BACK_CAMERA,
                                    preview,
                                    analysis,
                                )
                            }
                        }, ContextCompat.getMainExecutor(ctx))
                        previewView
                    },
                )
            }
        }
        if (scanStatus != null) {
            KomsCard {
                Text(scanStatus, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

@Composable
private fun MasterFeesTab(fees: List<FeeRecordDto>) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Text("Administrative Fee Records", style = MaterialTheme.typography.headlineSmall)
            Text("Status tracking only in exact INR paise. No online payment gateway.", style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
        }
        if (fees.isEmpty()) {
            item { KomsEmptyState("No fee records", "Record student fee statuses here.") }
        } else {
            items(fees) { f ->
                KomsCard {
                    Column {
                        Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                            Text(f.label, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                            KomsStatusChip(f.status)
                        }
                        Text("Amount: ${formatInrPaise(f.amountPaise)} · Paid: ${formatInrPaise(f.paidAmountPaise)}", style = MaterialTheme.typography.bodyMedium)
                        Text("Due: ${f.dueDate}", style = MaterialTheme.typography.labelSmall, color = KomsColors.MutedText)
                    }
                }
            }
        }
    }
}

@Composable
private fun MasterSeniorsTab(
    seniors: List<SeniorAssignmentDto>,
    onTogglePermission: (String, List<String>, String, Boolean) -> Unit,
    onRevoke: (String) -> Unit,
) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Text("Delegated Senior Assistants", style = MaterialTheme.typography.headlineSmall)
            Text("New Senior assignments start with ZERO permissions.", style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
        }
        if (seniors.isEmpty()) {
            item { KomsEmptyState("No seniors assigned", "Assign a Senior assistant and explicitly grant only required permissions.") }
        } else {
            items(seniors) { s ->
                val granted = s.permissions.map { it.permissionKey }
                KomsCard {
                    Column {
                        Text(s.seniorUser?.fullName ?: "Senior Assistant", style = MaterialTheme.typography.titleMedium)
                        Text(s.seniorUser?.email.orEmpty(), style = MaterialTheme.typography.labelSmall, color = KomsColors.MutedText)
                        Spacer(Modifier.height(8.dp))
                        seniorPermissionKeys.forEach { key ->
                            val enabled = granted.contains(key)
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(key.replace('_', ' '), style = MaterialTheme.typography.bodyMedium)
                                Switch(checked = enabled, onCheckedChange = { onTogglePermission(s.id, granted, key, it) })
                            }
                        }
                        Spacer(Modifier.height(6.dp))
                        OutlinedButton(onClick = { onRevoke(s.id) }, modifier = Modifier.fillMaxWidth()) {
                            Text("Revoke Senior Assignment", color = KomsColors.Crimson)
                        }
                    }
                }
            }
        }
    }
}
