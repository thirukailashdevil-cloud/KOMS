package com.koms.app.core.designsystem

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Official KOMS Brand Palette */
object KomsColors {
    val Crimson = Color(0xFFB5121B)
    val CrimsonDark = Color(0xFF8B0D14)
    val NearBlack = Color(0xFF121212)
    val SurfaceDark = Color(0xFF1E1E1E)
    val White = Color(0xFFFFFFFF)
    val SoftGrey = Color(0xFFF3F4F6)
    val BorderGrey = Color(0xFFE5E7EB)
    val MutedText = Color(0xFF6B7280)
    val Gold = Color(0xFFC8A951)
    val GoldSoft = Color(0xFFFAF5E4)
    val Success = Color(0xFF15803D)
    val SuccessBg = Color(0xFFDCFCE7)
    val Warning = Color(0xFFB45309)
    val WarningBg = Color(0xFFFEF3C7)
    val ErrorBg = Color(0xFFFEE2E2)
}

private val KomsLightColorScheme = lightColorScheme(
    primary = KomsColors.Crimson,
    onPrimary = KomsColors.White,
    primaryContainer = Color(0xFFFFDAD9),
    onPrimaryContainer = KomsColors.CrimsonDark,
    secondary = KomsColors.Gold,
    onSecondary = KomsColors.NearBlack,
    secondaryContainer = KomsColors.GoldSoft,
    onSecondaryContainer = KomsColors.NearBlack,
    tertiary = KomsColors.NearBlack,
    onTertiary = KomsColors.White,
    background = KomsColors.SoftGrey,
    onBackground = KomsColors.NearBlack,
    surface = KomsColors.White,
    onSurface = KomsColors.NearBlack,
    surfaceVariant = KomsColors.SoftGrey,
    onSurfaceVariant = KomsColors.MutedText,
    outline = KomsColors.BorderGrey,
    error = KomsColors.Crimson,
    onError = KomsColors.White,
    errorContainer = KomsColors.ErrorBg,
    onErrorContainer = KomsColors.CrimsonDark,
)

private val KomsTypography = Typography(
    displaySmall = TextStyle(fontSize = 28.sp, lineHeight = 34.sp, fontWeight = FontWeight.ExtraBold),
    headlineMedium = TextStyle(fontSize = 22.sp, lineHeight = 28.sp, fontWeight = FontWeight.Bold),
    headlineSmall = TextStyle(fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.Bold),
    titleMedium = TextStyle(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold),
    bodyLarge = TextStyle(fontSize = 15.sp, lineHeight = 22.sp),
    bodyMedium = TextStyle(fontSize = 13.sp, lineHeight = 18.sp),
    labelLarge = TextStyle(fontSize = 13.sp, lineHeight = 16.sp, fontWeight = FontWeight.SemiBold),
    labelSmall = TextStyle(fontSize = 11.sp, lineHeight = 14.sp, fontWeight = FontWeight.Medium),
)

private val KomsShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(18.dp),
)

@Composable
fun KomsTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = KomsLightColorScheme,
        typography = KomsTypography,
        shapes = KomsShapes,
        content = content,
    )
}
