package com.koms.app.feature.publichome

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Apartment
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Login
import androidx.compose.material.icons.filled.MilitaryTech
import androidx.compose.material.icons.filled.Verified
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.koms.app.R
import com.koms.app.core.designsystem.KomsBeltRibbon
import com.koms.app.core.designsystem.KomsCard
import com.koms.app.core.designsystem.KomsColors
import com.koms.app.core.designsystem.KomsEmptyState
import com.koms.app.core.designsystem.KomsOfflineBanner
import com.koms.app.core.designsystem.KomsTopBar
import com.koms.app.core.network.BeltLevelDto
import com.koms.app.core.network.DojoDto
import com.koms.app.core.network.PublicHomeResponse
import com.koms.app.data.KomsRepository
import com.koms.app.data.dojoKunPrecepts
import com.koms.app.data.publicReferenceBelts

@Composable
fun PublicHomeShell(
    repository: KomsRepository,
    onOpenLogin: () -> Unit,
    onOpenRegister: () -> Unit,
) {
    var tab by remember { mutableIntStateOf(0) }
    var homeData by remember { mutableStateOf<PublicHomeResponse?>(null) }
    var dojos by remember { mutableStateOf<List<DojoDto>>(emptyList()) }
    var belts by remember { mutableStateOf(publicReferenceBelts) }
    var apiOffline by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        repository.loadPublicHome()
            .onSuccess { homeData = it; apiOffline = false }
            .onFailure { apiOffline = true }
        repository.refreshPublicDojos().onSuccess { dojos = it }
        repository.refreshTrainingLevels().onSuccess { if (it.isNotEmpty()) belts = it }
    }

    Scaffold(
        topBar = {
            KomsTopBar(
                title = "KOMS",
                subtitle = "Okinawa Shorin Ryu India",
            )
        },
        bottomBar = {
            NavigationBar(containerColor = KomsColors.NearBlack) {
                val items = listOf(
                    Triple(0, "Home", Icons.Default.Home),
                    Triple(1, "Dojos", Icons.Default.Apartment),
                    Triple(2, "Belts", Icons.Default.MilitaryTech),
                    Triple(3, "Sign In", Icons.Default.Login),
                )
                items.forEach { (idx, label, icon) ->
                    NavigationBarItem(
                        selected = tab == idx,
                        onClick = { if (idx == 3) onOpenLogin() else tab = idx },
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
            if (apiOffline) KomsOfflineBanner()
            when (tab) {
                0 -> PublicOverviewTab(homeData, onOpenLogin, onOpenRegister) { tab = 1 }
                1 -> PublicDojosTab(dojos)
                2 -> PublicBeltsTab(belts)
            }
        }
    }
}

@Composable
private fun PublicOverviewTab(
    homeData: PublicHomeResponse?,
    onOpenLogin: () -> Unit,
    onOpenRegister: () -> Unit,
    onExploreDojos: () -> Unit,
) {
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(MaterialTheme.shapes.large)
                    .background(
                        Brush.linearGradient(
                            listOf(KomsColors.NearBlack, Color(0xFF2B0B0D), KomsColors.Crimson),
                        ),
                    )
                    .padding(20.dp),
            ) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Image(
                            painter = painterResource(id = R.drawable.koms_logo),
                            contentDescription = "KOMS",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(52.dp)
                                .clip(RoundedCornerShape(12.dp)),
                        )
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(
                                "TRADITIONAL OKINAWAN KARATE",
                                style = MaterialTheme.typography.labelSmall,
                                color = KomsColors.Gold,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(
                                "Okinawa Shorin Ryu\nKarate Do — India",
                                style = MaterialTheme.typography.headlineMedium,
                                color = KomsColors.White,
                            )
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(
                        "Discipline, kata precision, self-defense, and moral strength across affiliated KOMS dojos.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = KomsColors.White.copy(alpha = 0.88f),
                    )
                    Spacer(Modifier.height(16.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = onOpenLogin,
                            colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Gold, contentColor = KomsColors.NearBlack),
                            modifier = Modifier.weight(1f),
                        ) {
                            Text("Portal Sign In", fontWeight = FontWeight.Bold)
                        }
                        OutlinedButton(
                            onClick = onExploreDojos,
                            modifier = Modifier.weight(1f),
                        ) {
                            Text("Our Dojos", color = KomsColors.White)
                        }
                    }
                }
            }
        }

        item {
            KomsCard(borderColor = KomsColors.Gold.copy(alpha = 0.6f)) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Verified, contentDescription = null, tint = KomsColors.Crimson)
                        Spacer(Modifier.width(8.dp))
                        Text("New Student Admission", style = MaterialTheme.typography.titleMedium)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "Submit a registration request for your chosen dojo. Access is granted after email verification and Master approval.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = KomsColors.MutedText,
                    )
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = onOpenRegister,
                        colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Crimson),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Request Student Registration")
                    }
                }
            }
        }

        item {
            Text("Upcoming Events & Tournaments", style = MaterialTheme.typography.headlineSmall)
        }
        val events = homeData?.upcomingEvents.orEmpty()
        if (events.isEmpty()) {
            item {
                KomsEmptyState(
                    title = "No public events loaded",
                    message = "Connect the Render API + Supabase backend to display live tournaments and seminars.",
                    icon = Icons.Default.CalendarMonth,
                )
            }
        } else {
            items(events) { evt ->
                KomsCard {
                    Column {
                        Text(evt.eventDate, style = MaterialTheme.typography.labelSmall, color = KomsColors.Crimson)
                        Spacer(Modifier.height(4.dp))
                        Text(evt.title, style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(4.dp))
                        Text(evt.description, style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
                        Spacer(Modifier.height(6.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.LocationOn, contentDescription = null, tint = KomsColors.MutedText, modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(evt.location, style = MaterialTheme.typography.labelSmall, color = KomsColors.MutedText)
                        }
                    }
                }
            }
        }

        item {
            KomsCard(containerColor = KomsColors.NearBlack, borderColor = KomsColors.Gold) {
                Column {
                    Text("Dojo Kun — Five Precepts (道場訓)", style = MaterialTheme.typography.titleMedium, color = KomsColors.Gold)
                    Spacer(Modifier.height(8.dp))
                    dojoKunPrecepts.forEachIndexed { i, precept ->
                        Text(
                            "${i + 1}. $precept",
                            style = MaterialTheme.typography.bodyMedium,
                            color = KomsColors.White,
                            modifier = Modifier.padding(vertical = 2.dp),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PublicDojosTab(dojos: List<DojoDto>) {
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Approved Affiliated Dojos", style = MaterialTheme.typography.headlineSmall)
            Text(
                "Only Grand Master-approved active dojos appear in this public directory.",
                style = MaterialTheme.typography.bodyMedium,
                color = KomsColors.MutedText,
            )
        }
        if (dojos.isEmpty()) {
            item {
                KomsEmptyState(
                    title = "Directory awaiting live API",
                    message = "Once Supabase & Render are configured, approved active dojos appear here automatically.",
                    icon = Icons.Default.Apartment,
                )
            }
        } else {
            items(dojos) { dojo ->
                KomsCard {
                    Column {
                        Text(dojo.name, style = MaterialTheme.typography.titleMedium, color = KomsColors.Crimson)
                        Spacer(Modifier.height(4.dp))
                        Text(dojo.address, style = MaterialTheme.typography.bodyMedium)
                        if (dojo.trainingDays.isNotBlank() || dojo.trainingTime.isNotBlank()) {
                            Spacer(Modifier.height(4.dp))
                            Text(
                                "${dojo.trainingDays} · ${dojo.trainingTime}",
                                style = MaterialTheme.typography.labelSmall,
                                color = KomsColors.MutedText,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PublicBeltsTab(belts: List<BeltLevelDto>) {
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Kyu & Dan Belt Hierarchy", style = MaterialTheme.typography.headlineSmall)
            Text(
                "Authentic Okinawa Shorin Ryu progression from White Belt (10th Kyu) to Black Belt (1st Dan).",
                style = MaterialTheme.typography.bodyMedium,
                color = KomsColors.MutedText,
            )
        }
        items(belts) { b ->
            KomsBeltRibbon(
                kyuDanLabel = b.kyuDanLabel,
                beltName = b.beltName,
                colorHex = b.colorHex,
                textColorHex = b.textColorHex,
                summary = b.syllabusSummary,
            )
        }
    }
}
