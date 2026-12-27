package com.koms.app.feature.auth

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.koms.app.R
import com.koms.app.core.designsystem.KomsCard
import com.koms.app.core.designsystem.KomsColors
import com.koms.app.core.designsystem.KomsErrorBanner
import com.koms.app.core.designsystem.KomsStatusChip
import com.koms.app.core.network.MeResponse
import com.koms.app.core.network.StudentAppRequest
import com.koms.app.data.KomsRepository
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LoginScreen(
    repository: KomsRepository,
    onAuthenticated: (MeResponse) -> Unit,
    onForgotPassword: () -> Unit,
    onRegister: () -> Unit,
    onBack: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    Scaffold(
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = KomsColors.NearBlack,
                    titleContentColor = KomsColors.White,
                    navigationIconContentColor = KomsColors.White,
                ),
                title = { Text("KOMS Secure Sign In") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "Back")
                    }
                },
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Image(
                painter = painterResource(id = R.drawable.koms_logo),
                contentDescription = "KOMS",
                contentScale = ContentScale.Crop,
                modifier = Modifier.size(84.dp).clip(CircleShape),
            )
            Spacer(Modifier.height(12.dp))
            Text("Welcome Back", style = MaterialTheme.typography.headlineMedium)
            Text(
                "Sign in with your verified KOMS email & password. Portal access is assigned strictly by the server.",
                style = MaterialTheme.typography.bodyMedium,
                color = KomsColors.MutedText,
            )
            Spacer(Modifier.height(20.dp))

            KomsCard {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    if (error != null) KomsErrorBanner(error!!)

                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it; error = null },
                        label = { Text("Email address") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it; error = null },
                        label = { Text("Password") },
                        singleLine = true,
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    if (showPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                    contentDescription = "Toggle password",
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                    )

                    Button(
                        onClick = {
                            if (email.isBlank() || password.isBlank()) {
                                error = "Please enter both email and password."
                                return@Button
                            }
                            loading = true
                            error = null
                            scope.launch {
                                repository.signIn(email, password)
                                    .onSuccess { me -> onAuthenticated(me) }
                                    .onFailure { err -> error = err.message ?: "Unable to sign in." }
                                loading = false
                            }
                        },
                        enabled = !loading,
                        colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Crimson),
                        modifier = Modifier.fillMaxWidth().height(50.dp),
                    ) {
                        if (loading) {
                            CircularProgressIndicator(color = KomsColors.White, modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                        } else {
                            Text("Sign In", fontWeight = FontWeight.Bold)
                        }
                    }

                    TextButton(onClick = onForgotPassword, modifier = Modifier.align(Alignment.End)) {
                        Text("Forgot password?", color = KomsColors.Crimson)
                    }
                }
            }

            Spacer(Modifier.height(14.dp))
            TextButton(onClick = onRegister) {
                Text("New student? Submit registration request", color = KomsColors.NearBlack)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ForgotPasswordScreen(repository: KomsRepository, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    var email by remember { mutableStateOf("") }
    var statusMsg by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    Scaffold(
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = KomsColors.NearBlack,
                    titleContentColor = KomsColors.White,
                    navigationIconContentColor = KomsColors.White,
                ),
                title = { Text("Reset Password") },
                navigationIcon = {
                    IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, contentDescription = "Back") }
                },
            )
        },
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding).padding(20.dp)) {
            KomsCard {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Enter your registered email to receive a password reset link.", style = MaterialTheme.typography.bodyMedium)
                    if (error != null) KomsErrorBanner(error!!)
                    if (statusMsg != null) KomsStatusChip(statusMsg!!)
                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = { Text("Email address") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                repository.sendPasswordReset(email)
                                    .onSuccess { statusMsg = "Reset email sent if account exists" }
                                    .onFailure { error = it.message }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Crimson),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Send Reset Link")
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RegisterRequestScreen(repository: KomsRepository, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    var dojoId by remember { mutableStateOf("") }
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var notes by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    Scaffold(
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = KomsColors.NearBlack,
                    titleContentColor = KomsColors.White,
                    navigationIconContentColor = KomsColors.White,
                ),
                title = { Text("Student Registration Request") },
                navigationIcon = {
                    IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, contentDescription = "Back") }
                },
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
        ) {
            KomsCard {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        "Requests stay PENDING until verified and approved by the selected dojo's Master.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = KomsColors.MutedText,
                    )
                    if (error != null) KomsErrorBanner(error!!)
                    if (result != null) Text(result!!, color = KomsColors.Success, fontWeight = FontWeight.SemiBold)

                    OutlinedTextField(value = dojoId, onValueChange = { dojoId = it }, label = { Text("Selected Dojo UUID") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = fullName, onValueChange = { fullName = it }, label = { Text("Full Name") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("Email") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("Phone Number") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = notes, onValueChange = { notes = it }, label = { Text("Notes (optional)") }, modifier = Modifier.fillMaxWidth())

                    Button(
                        onClick = {
                            scope.launch {
                                repository.submitStudentApplication(
                                    StudentAppRequest(dojoId.trim(), fullName.trim(), email.trim(), phone.trim(), notes.ifBlank { null }),
                                )
                                    .onSuccess { result = "Application submitted! Status: PENDING approval." }
                                    .onFailure { error = it.message ?: "Submission failed." }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Crimson),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Submit Request")
                    }
                }
            }
        }
    }
}

@Composable
fun AccountStatusScreen(
    me: MeResponse?,
    onSignOut: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        KomsCard {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("Account Status Notice", style = MaterialTheme.typography.headlineSmall)
                Spacer(Modifier.height(10.dp))
                KomsStatusChip(me?.accountStatus ?: "UNKNOWN")
                Spacer(Modifier.height(10.dp))
                Text(
                    "Your account is not yet active for any portal workspace. Complete email verification or await Master / Grand Master approval.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = KomsColors.MutedText,
                )
                Spacer(Modifier.height(16.dp))
                Button(
                    onClick = onSignOut,
                    colors = ButtonDefaults.buttonColors(containerColor = KomsColors.Crimson),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("Sign Out")
                }
            }
        }
    }
}
