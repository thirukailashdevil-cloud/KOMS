package com.koms.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.koms.app.core.designsystem.KomsLoadingState
import com.koms.app.core.designsystem.KomsTheme
import com.koms.app.core.network.MeResponse
import com.koms.app.data.KomsRepository
import com.koms.app.data.resolvePortalDestination
import com.koms.app.feature.auth.AccountStatusScreen
import com.koms.app.feature.auth.ForgotPasswordScreen
import com.koms.app.feature.auth.LoginScreen
import com.koms.app.feature.auth.RegisterRequestScreen
import com.koms.app.feature.grandmaster.GrandMasterPortalShell
import com.koms.app.feature.master.MasterPortalShell
import com.koms.app.feature.publichome.PublicHomeShell
import com.koms.app.feature.senior.SeniorPortalShell
import com.koms.app.feature.student.StudentPortalShell
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.launch
import javax.inject.Inject

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    @Inject lateinit var repository: KomsRepository

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            KomsTheme {
                KomsRootApp(repository)
            }
        }
    }
}

@Composable
private fun KomsRootApp(repository: KomsRepository) {
    val navController = rememberNavController()
    val scope = rememberCoroutineScope()
    var currentUser by remember { mutableStateOf<MeResponse?>(null) }
    var checkedSession by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        if (repository.hasStoredSession()) {
            repository.restoreSession().onSuccess { currentUser = it }
        }
        checkedSession = true
    }

    if (!checkedSession) {
        KomsLoadingState("Restoring KOMS session…")
        return
    }

    val startRoute = remember(currentUser) {
        val me = currentUser
        if (me == null) "public" else resolvePortalDestination(me)
    }

    fun signOut() {
        scope.launch {
            repository.signOut()
            currentUser = null
            navController.navigate("public") { popUpTo(0) { inclusive = true } }
        }
    }

    NavHost(navController = navController, startDestination = startRoute) {
        composable("public") {
            PublicHomeShell(
                repository = repository,
                onOpenLogin = { navController.navigate("login") },
                onOpenRegister = { navController.navigate("register") },
            )
        }
        composable("login") {
            LoginScreen(
                repository = repository,
                onAuthenticated = { me ->
                    currentUser = me
                    val dest = resolvePortalDestination(me)
                    navController.navigate(dest) { popUpTo(0) { inclusive = true } }
                },
                onForgotPassword = { navController.navigate("forgot") },
                onRegister = { navController.navigate("register") },
                onBack = { navController.popBackStack() },
            )
        }
        composable("forgot") {
            ForgotPasswordScreen(repository = repository, onBack = { navController.popBackStack() })
        }
        composable("register") {
            RegisterRequestScreen(repository = repository, onBack = { navController.popBackStack() })
        }
        composable("account_status") {
            AccountStatusScreen(me = currentUser, onSignOut = ::signOut)
        }
        composable("grand_master") {
            val me = currentUser ?: return@composable
            GrandMasterPortalShell(me = me, repository = repository, onSignOut = ::signOut)
        }
        composable("master") {
            val me = currentUser ?: return@composable
            MasterPortalShell(me = me, repository = repository, onSignOut = ::signOut)
        }
        composable("senior") {
            val me = currentUser ?: return@composable
            SeniorPortalShell(me = me, repository = repository, onSignOut = ::signOut)
        }
        composable("student") {
            val me = currentUser ?: return@composable
            StudentPortalShell(me = me, repository = repository, onSignOut = ::signOut)
        }
    }
}
