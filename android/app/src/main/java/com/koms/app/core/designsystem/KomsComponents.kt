package com.koms.app.core.designsystem

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.koms.app.R
import java.util.Locale

/** Formats integer paise into exact INR display string without floating-point arithmetic. */
fun formatInrPaise(paise: Long): String {
    val negative = paise < 0
    val absVal = if (negative) -paise else paise
    val rupees = absVal / 100L
    val remPaise = absVal % 100L
    val grouped = formatIndianGrouping(rupees)
    val sign = if (negative) "-" else ""
    return if (remPaise == 0L) "$sign₹$grouped" else "$sign₹$grouped.${String.format(Locale.US, "%02d", remPaise)}"
}

private fun formatIndianGrouping(rupees: Long): String {
    val s = rupees.toString()
    if (s.length <= 3) return s
    val lastThree = s.takeLast(3)
    val rest = s.dropLast(3)
    val sb = StringBuilder()
    for (i in rest.indices) {
        sb.append(rest[i])
        val posFromRight = rest.length - 1 - i
        if (posFromRight > 0 && posFromRight % 2 == 0) {
            sb.append(',')
        }
    }
    sb.append(',').append(lastThree)
    return sb.toString()
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun KomsTopBar(
    title: String,
    subtitle: String,
    onSignOut: (() -> Unit)? = null,
    actions: @Composable () -> Unit = {},
) {
    TopAppBar(
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = KomsColors.NearBlack,
            titleContentColor = KomsColors.White,
            actionIconContentColor = KomsColors.Gold,
        ),
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(
                    painter = painterResource(id = R.drawable.koms_logo),
                    contentDescription = "KOMS logo",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .border(1.5.dp, KomsColors.Gold, CircleShape),
                )
                Spacer(Modifier.width(10.dp))
                Column {
                    Text(
                        text = title,
                        style = MaterialTheme.typography.titleMedium,
                        color = KomsColors.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.labelSmall,
                        color = KomsColors.Gold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        },
        actions = {
            actions()
            if (onSignOut != null) {
                IconButton(onClick = onSignOut) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.Logout,
                        contentDescription = "Sign out",
                        tint = KomsColors.White,
                    )
                }
            }
        },
    )
}

@Composable
fun KomsCard(
    modifier: Modifier = Modifier,
    borderColor: Color = KomsColors.BorderGrey,
    containerColor: Color = KomsColors.White,
    content: @Composable () -> Unit,
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        colors = CardDefaults.cardColors(containerColor = containerColor),
        border = BorderStroke(1.dp, borderColor),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Box(modifier = Modifier.padding(16.dp)) {
            content()
        }
    }
}

@Composable
fun KomsKpiCard(
    label: String,
    value: String,
    icon: ImageVector,
    modifier: Modifier = Modifier,
    accent: Color = KomsColors.Crimson,
) {
    KomsCard(modifier = modifier) {
        Column {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(label, style = MaterialTheme.typography.labelSmall, color = KomsColors.MutedText)
                Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(18.dp))
            }
            Spacer(Modifier.height(6.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.headlineMedium,
                color = KomsColors.NearBlack,
                fontWeight = FontWeight.ExtraBold,
            )
        }
    }
}

@Composable
fun KomsStatusChip(text: String) {
    val norm = text.uppercase()
    val (bg, fg) = when {
        norm in setOf("ACTIVE", "APPROVED", "PAID", "PRESENT", "SELECTED", "PUBLISHED") ->
            KomsColors.SuccessBg to KomsColors.Success
        norm in setOf("PENDING", "PENDING_APPROVAL", "PENDING_VERIFICATION", "PARTIAL", "LATE", "SUBMITTED", "SHORTLISTED", "PENDING SYNC") ->
            KomsColors.WarningBg to KomsColors.Warning
        norm in setOf("REJECTED", "SUSPENDED", "OVERDUE", "ABSENT", "DUE") ->
            KomsColors.ErrorBg to KomsColors.CrimsonDark
        else -> KomsColors.SoftGrey to KomsColors.NearBlack
    }
    Surface(
        color = bg,
        shape = RoundedCornerShape(999.dp),
    ) {
        Text(
            text = text.replace('_', ' '),
            color = fg,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
        )
    }
}

@Composable
fun KomsBeltRibbon(
    kyuDanLabel: String,
    beltName: String,
    colorHex: String,
    textColorHex: String,
    summary: String,
) {
    val bgColor = runCatching { Color(android.graphics.Color.parseColor(colorHex)) }.getOrDefault(KomsColors.NearBlack)
    val fgColor = runCatching { Color(android.graphics.Color.parseColor(textColorHex)) }.getOrDefault(KomsColors.White)

    KomsCard {
        Column {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .background(bgColor)
                    .border(
                        width = 1.dp,
                        color = if (bgColor == Color.White) KomsColors.BorderGrey else KomsColors.Gold.copy(alpha = 0.4f),
                        shape = RoundedCornerShape(8.dp),
                    )
                    .padding(horizontal = 14.dp, vertical = 10.dp),
            ) {
                Text(kyuDanLabel, color = fgColor, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Text("KOMS", color = fgColor.copy(alpha = 0.85f), fontWeight = FontWeight.ExtraBold, fontSize = 11.sp)
            }
            Spacer(Modifier.height(10.dp))
            Text(beltName, style = MaterialTheme.typography.titleMedium, color = KomsColors.NearBlack)
            Spacer(Modifier.height(4.dp))
            Text(summary, style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
        }
    }
}

@Composable
fun KomsOfflineBanner(pendingCount: Int = 0) {
    Surface(
        color = KomsColors.WarningBg,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
        ) {
            Icon(Icons.Default.CloudOff, contentDescription = null, tint = KomsColors.Warning, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(8.dp))
            val msg = if (pendingCount > 0) {
                "Backend not connected — showing cached view ($pendingCount pending sync)"
            } else {
                "Offline / API unconfigured — configure KOMS_API_BASE_URL to sync live data"
            }
            Text(msg, style = MaterialTheme.typography.labelSmall, color = KomsColors.Warning)
        }
    }
}

@Composable
fun KomsLoadingState(message: String = "Loading KOMS data…") {
    Box(modifier = Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            CircularProgressIndicator(color = KomsColors.Crimson)
            Spacer(Modifier.height(12.dp))
            Text(message, style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
        }
    }
}

@Composable
fun KomsEmptyState(title: String, message: String, icon: ImageVector = Icons.Default.Inbox) {
    KomsCard {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
        ) {
            Icon(icon, contentDescription = null, tint = KomsColors.MutedText, modifier = Modifier.size(34.dp))
            Spacer(Modifier.height(8.dp))
            Text(title, style = MaterialTheme.typography.titleMedium, color = KomsColors.NearBlack)
            Spacer(Modifier.height(4.dp))
            Text(message, style = MaterialTheme.typography.bodyMedium, color = KomsColors.MutedText)
        }
    }
}

@Composable
fun KomsErrorBanner(message: String) {
    Surface(
        color = KomsColors.ErrorBg,
        shape = MaterialTheme.shapes.small,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(12.dp),
        ) {
            Icon(Icons.Default.ErrorOutline, contentDescription = null, tint = KomsColors.Crimson, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(message, style = MaterialTheme.typography.bodyMedium, color = KomsColors.CrimsonDark)
        }
    }
}
