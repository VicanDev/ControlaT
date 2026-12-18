package lat.contro.app.ui.profile

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.Mail
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.AccountMember
import lat.contro.app.domain.model.Invitation
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.auth.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun JointAccountScreen(
    onNavigateBack: () -> Unit,
    onInvitationAccepted: () -> Unit = {},
    viewModel: JointAccountViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val uiState by viewModel.uiState.collectAsState()
    val operationLoading by viewModel.operationLoading.collectAsState()
    val isControlaTodo by viewModel.isControlaTodo.collectAsState()

    var showInviteDialog by remember { mutableStateOf(false) }
    var showPlanInfoDialog by remember { mutableStateOf(false) }

    AuroraBackground {
        Scaffold(
            containerColor = Color.Transparent,
            topBar = {
                TopAppBar(
                    title = { Text("Cuentas Compartidas / Pareja", fontFamily = BrandMediumFont, color = Color.White) },
                    navigationIcon = {
                        IconButton(onClick = onNavigateBack) {
                            Icon(Icons.Filled.ArrowBack, contentDescription = "Atrás", tint = Color.White)
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = Color.Transparent,
                        titleContentColor = Color.White
                    )
                )
            }
        ) { paddingValues ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
            ) {
            when (val state = uiState) {
                is JointAccountUiState.Idle -> {
                    // Carga inicial
                }
                is JointAccountUiState.Loading -> {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = Emerald500)
                    }
                }
                is JointAccountUiState.Error -> {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(24.dp),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(
                            Icons.Filled.Error,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.error,
                            modifier = Modifier.size(64.dp)
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        Text(
                            text = state.message,
                            style = MaterialTheme.typography.bodyLarge,
                            textAlign = TextAlign.Center,
                            color = MaterialTheme.colorScheme.onBackground
                        )
                        Spacer(modifier = Modifier.height(24.dp))
                        Button(
                            onClick = { viewModel.loadData() },
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald500)
                        ) {
                            Text("Reintentar")
                        }
                    }
                }
                is JointAccountUiState.Success -> {
                    JointAccountContent(
                        state = state,
                        viewModel = viewModel,
                        onInviteClick = {
                            if (!isControlaTodo) {
                                showPlanInfoDialog = true
                            } else {
                                showInviteDialog = true
                            }
                        },
                        onInvitationAccepted = onInvitationAccepted
                    )
                }
            }

            if (operationLoading) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.4f)),
                    contentAlignment = Alignment.Center
                ) {
                    Card(
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                    ) {
                        Row(
                            modifier = Modifier.padding(24.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            CircularProgressIndicator(color = Emerald500)
                            Text("Procesando...", fontWeight = FontWeight.Medium)
                        }
                    }
                }
            }

            if (showInviteDialog) {
                InviteMemberDialog(
                    onDismiss = { showInviteDialog = false },
                    onConfirm = { email, role ->
                        showInviteDialog = false
                        viewModel.inviteMember(
                            email = email,
                            role = role,
                            onSuccess = {
                                Toast.makeText(context, "Invitación enviada exitosamente", Toast.LENGTH_LONG).show()
                            },
                            onError = { error ->
                                Toast.makeText(context, error, Toast.LENGTH_LONG).show()
                            }
                        )
                    }
                )
            }

            if (showPlanInfoDialog) {
                AlertDialog(
                    onDismissRequest = { showPlanInfoDialog = false },
                    icon = {
                        Box(
                            modifier = Modifier
                                .size(56.dp)
                                .clip(CircleShape)
                                .background(Color(0xFFF97316).copy(alpha = 0.15f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Stars,
                                contentDescription = null,
                                tint = Color(0xFFF97316),
                                modifier = Modifier.size(28.dp)
                            )
                        }
                    },
                    title = {
                        Text(
                            "Plan ControlaTodo Requerido",
                            fontFamily = BrandTitleFont,
                            fontSize = 18.sp,
                            textAlign = TextAlign.Center,
                            color = Color.White
                        )
                    },
                    text = {
                        Column(
                            modifier = Modifier.padding(vertical = 4.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                "Crear un espacio mancomunado e invitar a tu pareja es exclusivo del Plan ControlaTodo 🚀.",
                                fontFamily = BrandMediumFont,
                                fontSize = 14.sp,
                                color = Color.White
                            )
                            Text(
                                "• Si deseas iniciar la vinculación tú mismo, puedes actualizar tu suscripción desde el Acceso Web (controla-t.vercel.app).\n\n• Si tu pareja ya cuenta con Plan ControlaTodo, pídele que ingrese tu correo en su app para enviarte una invitación. Al recibirla, aparecerá aquí arriba para que la aceptes directamente sin costo.",
                                fontFamily = BrandNormalFont,
                                fontSize = 13.sp,
                                color = Color.White.copy(alpha = 0.8f)
                            )
                        }
                    },
                    confirmButton = {
                        Button(
                            onClick = { showPlanInfoDialog = false },
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Entendido", fontFamily = BrandMediumFont)
                        }
                    },
                    shape = RoundedCornerShape(20.dp),
                    containerColor = Slate900
                )
            }
        }
        }
    }
}

@Composable
fun JointAccountContent(
    state: JointAccountUiState.Success,
    viewModel: JointAccountViewModel,
    onInviteClick: () -> Unit,
    onInvitationAccepted: () -> Unit = {}
) {
    val context = LocalContext.current
    val scrollState = rememberScrollState()
    
    // Estado para la pantalla de éxito
    var showSuccessOverlay by remember { mutableStateOf(false) }

    // Determinamos si el usuario es dueño de una cuenta compartida activa o si es miembro de una
    val isOwner = state.memberships.isEmpty() // Si no es miembro de nadie más, administra su propio espacio familiar.
    val activeMember = state.members.firstOrNull { it.status == "active" }
    val pendingSentInvite = state.sentInvitations.firstOrNull { it.status == "pending" }
    
    // Capacidad máxima de 2 usuarios (dueño + 1 miembro activo o invitación pendiente)
    val hasReachedLimit = activeMember != null || pendingSentInvite != null

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp)
        ) {
            // Banner Informativo del Límite de 2 Usuarios
            Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(
                    Brush.horizontalGradient(
                        colors = listOf(Emerald700, Emerald500)
                    )
                )
                .padding(20.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        Icons.Filled.People,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(28.dp)
                    )
                    Spacer(modifier = Modifier.width(12.dp))
                    Text(
                        "Plan Familiar Mancomunado",
                        fontSize = 16.sp,
                        fontFamily = BrandTitleFont,
                        color = Color.White
                    )
                }
                Text(
                    "Conecta tu cuenta con otra persona para sincronizar presupuestos, deudas y registrar transacciones conjuntamente en tiempo real.",
                    fontSize = 14.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.9f)
                )
                Divider(color = Color.White.copy(alpha = 0.2f), modifier = Modifier.padding(vertical = 4.dp))
                Text(
                    "Capacidad máxima de tu cuenta mancomunada: 2 usuarios (Propietario + 1 Miembro).",
                    fontSize = 12.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White
                )
            }
        }

        // Bandeja de Invitaciones Recibidas (Si tengo alguna pendiente de mi email)
        if (state.receivedInvitations.isNotEmpty()) {
            Text(
                "Invitaciones Recibidas",
                fontFamily = BrandTitleFont,
                fontSize = 16.sp,
                color = Emerald500
            )

            state.receivedInvitations.forEach { invitation ->
                ReceivedInvitationCard(
                    invitation = invitation,
                    onAccept = {
                        viewModel.acceptInvitation(
                            token = invitation.token,
                            onSuccess = {
                                // Mostrar la animación de éxito en vez de navegar de inmediato
                                showSuccessOverlay = true
                            },
                            onError = { error ->
                                Toast.makeText(context, error, Toast.LENGTH_LONG).show()
                            }
                        )
                    },
                    onReject = {
                        viewModel.rejectInvitation(
                            id = invitation.id,
                            onSuccess = {
                                Toast.makeText(context, "Invitación rechazada", Toast.LENGTH_LONG).show()
                            },
                            onError = { error ->
                                Toast.makeText(context, error, Toast.LENGTH_LONG).show()
                            }
                        )
                    }
                )
            }
        }

        // Sección de Miembros del Grupo
        Text(
            "Miembros Activos",
            fontFamily = BrandTitleFont,
            fontSize = 16.sp,
            color = Color.White
        )

        // Tarjeta para el Dueño
        if (state.memberships.isEmpty()) {
            // Caso A: Yo soy el dueño original del espacio de administración.
            MemberCard(
                email = state.userEmail,
                name = "Tú",
                role = "owner",
                joinedAt = "Creador",
                isMe = true,
                onRemoveClick = null,
                onChangeRoleClick = null
            )

            activeMember?.let { member ->
                val profileName = member.member_profile?.full_name?.takeIf { it.isNotBlank() } ?: "Miembro Familiar"
                val profileEmail = member.member_profile?.email?.takeIf { it.isNotBlank() } ?: "usuario@email.com"
                
                var showRoleMenu by remember { mutableStateOf(false) }

                Box {
                    MemberCard(
                        email = profileEmail,
                        name = profileName,
                        role = member.role,
                        joinedAt = "Unido el: ${member.joined_at?.take(10) ?: ""}",
                        isMe = false,
                        onRemoveClick = {
                            viewModel.removeMember(
                                memberId = member.id,
                                onSuccess = {
                                    Toast.makeText(context, "Miembro eliminado correctamente", Toast.LENGTH_LONG).show()
                                },
                                onError = { error ->
                                    Toast.makeText(context, error, Toast.LENGTH_LONG).show()
                                }
                            )
                        },
                        onChangeRoleClick = {
                            showRoleMenu = true
                        }
                    )

                    DropdownMenu(
                        expanded = showRoleMenu,
                        onDismissRequest = { showRoleMenu = false }
                    ) {
                        DropdownMenuItem(
                            text = { Text("Co-dueño") },
                            onClick = {
                                showRoleMenu = false
                                viewModel.updateMemberRole(member.id, "co-owner", {
                                    Toast.makeText(context, "Rol actualizado a Co-dueño", Toast.LENGTH_SHORT).show()
                                }, {
                                    Toast.makeText(context, it, Toast.LENGTH_LONG).show()
                                })
                            }
                        )
                        DropdownMenuItem(
                            text = { Text("Editor") },
                            onClick = {
                                showRoleMenu = false
                                viewModel.updateMemberRole(member.id, "editor", {
                                    Toast.makeText(context, "Rol actualizado a Editor", Toast.LENGTH_SHORT).show()
                                }, {
                                    Toast.makeText(context, it, Toast.LENGTH_LONG).show()
                                })
                            }
                        )
                        DropdownMenuItem(
                            text = { Text("Visualizador") },
                            onClick = {
                                showRoleMenu = false
                                viewModel.updateMemberRole(member.id, "viewer", {
                                    Toast.makeText(context, "Rol actualizado a Visualizador", Toast.LENGTH_SHORT).show()
                                }, {
                                    Toast.makeText(context, it, Toast.LENGTH_LONG).show()
                                })
                            }
                        )
                    }
                }
            }
        } else {
            // Caso B: Yo soy miembro invitado de la cuenta de otra persona.
            val membership = state.memberships.first()
            val ownerName = membership.owner_profile?.full_name?.takeIf { it.isNotBlank() } ?: "Propietario"
            val ownerEmail = membership.owner_profile?.email?.takeIf { it.isNotBlank() } ?: "usuario@email.com"

            // Muestra al propietario
            MemberCard(
                email = ownerEmail,
                name = ownerName,
                role = "owner",
                joinedAt = "Dueño de la Cuenta",
                isMe = false,
                onRemoveClick = null,
                onChangeRoleClick = null
            )

            // Me muestra a mí
            MemberCard(
                email = state.userEmail,
                name = "Tú",
                role = membership.role,
                joinedAt = "Unido el: ${membership.joined_at?.take(10) ?: ""}",
                isMe = true,
                onRemoveClick = {
                    viewModel.removeMember(
                        memberId = membership.id,
                        onSuccess = {
                            Toast.makeText(context, "Has salido de la cuenta mancomunada", Toast.LENGTH_LONG).show()
                        },
                        onError = { error ->
                            Toast.makeText(context, error, Toast.LENGTH_LONG).show()
                        }
                    )
                },
                onChangeRoleClick = null
            )
        }

        // Sección de Invitaciones Enviadas
        if (state.memberships.isEmpty() && state.sentInvitations.isNotEmpty()) {
            Text(
                "Invitaciones Enviadas",
                fontFamily = BrandTitleFont,
                fontSize = 16.sp,
                color = Color.White
            )

            state.sentInvitations.forEach { invite ->
                SentInvitationCard(
                    invitation = invite,
                    onCancel = {
                        viewModel.cancelInvitation(
                            id = invite.id,
                            onSuccess = {
                                Toast.makeText(context, "Invitación cancelada", Toast.LENGTH_LONG).show()
                            },
                            onError = { error ->
                                Toast.makeText(context, error, Toast.LENGTH_LONG).show()
                            }
                        )
                    }
                )
            }
        }

        // Botón para Invitar
        if (state.memberships.isEmpty()) {
            Spacer(modifier = Modifier.height(12.dp))
            if (hasReachedLimit) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.05f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Icon(
                            Icons.Filled.Lock,
                            contentDescription = null,
                            tint = Color.White.copy(alpha = 0.7f)
                        )
                        Text(
                            "Has alcanzado el límite máximo de 2 usuarios en tu cuenta familiar. No puedes enviar más invitaciones.",
                            fontSize = 14.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.7f)
                        )
                    }
                }
            } else {
                Button(
                    onClick = onInviteClick,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp),
                    shape = RoundedCornerShape(16.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500)
                ) {
                    Icon(Icons.Filled.PersonAdd, contentDescription = null)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Invitar Miembro por Email", fontFamily = BrandMediumFont, fontSize = 16.sp)
                }
            }
        }
    } // Ends Column

    // --- OVERLAY DE ÉXITO ---
    androidx.compose.animation.AnimatedVisibility(
        visible = showSuccessOverlay,
        enter = androidx.compose.animation.fadeIn(animationSpec = androidx.compose.animation.core.tween(500)) + androidx.compose.animation.scaleIn(initialScale = 0.8f, animationSpec = androidx.compose.animation.core.tween(500)),
        exit = androidx.compose.animation.fadeOut()
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Slate900) // Fondo oscuro completo
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                // Círculo decorativo con icono
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Emerald500.copy(alpha = 0.2f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Filled.CheckCircle,
                        contentDescription = "Éxito",
                        tint = Emerald500,
                        modifier = Modifier.size(60.dp)
                    )
                }

                Spacer(modifier = Modifier.height(32.dp))

                Text(
                    text = "¡Invitación Aceptada!",
                    fontFamily = BrandTitleFont,
                    fontSize = 28.sp,
                    color = Color.White,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center
                )

                Spacer(modifier = Modifier.height(16.dp))

                Text(
                    text = "Ahora compartes una cuenta familiar. Tus finanzas, presupuestos y beneficios Premium están sincronizados.",
                    fontFamily = BrandNormalFont,
                    fontSize = 15.sp,
                    color = Color.White.copy(alpha = 0.7f),
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 20.dp)
                )

                Spacer(modifier = Modifier.height(48.dp))

                Button(
                    onClick = {
                        showSuccessOverlay = false
                        onInvitationAccepted()
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp)
                        .clip(RoundedCornerShape(16.dp)),
                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500)
                ) {
                    Text(
                        "Ir al Dashboard Compartido",
                        fontFamily = BrandMediumFont,
                        fontSize = 16.sp,
                        color = Color.White
                    )
                }
            }
        }
    }
} // Ends Box
} // Ends JointAccountContent

@Composable
fun MemberCard(
    email: String,
    name: String,
    role: String,
    joinedAt: String,
    isMe: Boolean,
    onRemoveClick: (() -> Unit)?,
    onChangeRoleClick: (() -> Unit)?
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.05f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(Emerald500.copy(alpha = 0.15f)),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = (name.firstOrNull() ?: email.firstOrNull() ?: 'U').uppercaseChar().toString(),
                    fontSize = 18.sp,
                    fontFamily = BrandTitleFont,
                    color = Emerald500
                )
            }

            Spacer(modifier = Modifier.width(16.dp))

            Column(modifier = Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = name,
                        fontFamily = BrandTitleFont,
                        fontSize = 15.sp,
                        color = Color.White
                    )
                    RoleBadge(role)
                }
                Text(
                    text = email,
                    fontSize = 13.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.8f)
                )
                Text(
                    text = joinedAt,
                    fontSize = 11.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.6f)
                )
            }

            if (onRemoveClick != null || onChangeRoleClick != null) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (onChangeRoleClick != null) {
                        IconButton(onClick = onChangeRoleClick) {
                            Icon(
                                Icons.Filled.Edit,
                                contentDescription = "Cambiar Rol",
                                tint = Emerald500
                            )
                        }
                    }
                    if (onRemoveClick != null) {
                        var showConfirmDialog by remember { mutableStateOf(false) }

                        IconButton(onClick = { showConfirmDialog = true }) {
                            Icon(
                                imageVector = if (isMe) Icons.Filled.ExitToApp else Icons.Filled.Delete,
                                contentDescription = if (isMe) "Salir de la Cuenta" else "Eliminar Miembro",
                                tint = MaterialTheme.colorScheme.error
                            )
                        }

                        if (showConfirmDialog) {
                            AlertDialog(
                                onDismissRequest = { showConfirmDialog = false },
                                title = { Text(if (isMe) "Salir del Grupo" else "Eliminar Miembro") },
                                text = { Text(if (isMe) "¿Estás seguro de que deseas salir de este grupo mancomunado?" else "¿Estás seguro de que deseas remover a este miembro de tu cuenta familiar?") },
                                confirmButton = {
                                    TextButton(onClick = {
                                        showConfirmDialog = false
                                        onRemoveClick()
                                    }) {
                                        Text("Confirmar", color = MaterialTheme.colorScheme.error)
                                    }
                                },
                                dismissButton = {
                                    TextButton(onClick = { showConfirmDialog = false }) {
                                        Text("Cancelar")
                                    }
                                }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ReceivedInvitationCard(
    invitation: Invitation,
    onAccept: () -> Unit,
    onReject: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
        border = BorderStroke(1.dp, Emerald500.copy(alpha = 0.5f))
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    Icons.Filled.Mail,
                    contentDescription = null,
                    tint = Emerald500,
                    modifier = Modifier.size(36.dp)
                )
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(
                        text = "Invitación de ${invitation.inviter_profile?.full_name ?: "otro usuario"}",
                        fontFamily = BrandTitleFont,
                        fontSize = 15.sp,
                        color = Color.White
                    )
                    Text(
                        text = invitation.inviter_profile?.email ?: "",
                        fontSize = 12.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.7f)
                    )
                }
            }

            Text(
                text = "Te invita a unirte como miembro con el rol de:",
                fontSize = 13.sp,
                fontFamily = BrandNormalFont,
                color = Color.White.copy(alpha = 0.8f)
            )

            Row(verticalAlignment = Alignment.CenterVertically) {
                RoleBadge(role = invitation.role)
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = onAccept,
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("Aceptar", fontFamily = BrandMediumFont)
                }
                OutlinedButton(
                    onClick = onReject,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.5f))
                ) {
                    Text("Rechazar", fontFamily = BrandMediumFont)
                }
            }
        }
    }
}

@Composable
fun SentInvitationCard(
    invitation: Invitation,
    onCancel: () -> Unit
) {
    val clipboardManager = LocalClipboardManager.current
    val context = LocalContext.current
    
    // URL simulada o de invitación (TWA)
    val invitationUrl = "https://controla-t.vercel.app/invite/${invitation.token}"

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.05f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = invitation.invitee_email,
                        fontFamily = BrandTitleFont,
                        fontSize = 14.sp,
                        color = Color.White
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "Expiración: ${invitation.expires_at?.take(10) ?: ""}",
                            fontSize = 11.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.7f)
                        )
                        RoleBadge(role = invitation.role)
                    }
                }

                IconButton(onClick = onCancel) {
                    Icon(
                        Icons.Filled.Close,
                        contentDescription = "Cancelar Invitación",
                        tint = MaterialTheme.colorScheme.error
                    )
                }
            }

            Divider(color = Color.White.copy(alpha = 0.1f))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Slate900.copy(alpha = 0.4f))
                    .border(
                        1.dp,
                        Color.White.copy(alpha = 0.1f),
                        RoundedCornerShape(12.dp)
                    )
                    .clickable {
                        clipboardManager.setText(AnnotatedString(invitationUrl))
                        Toast
                            .makeText(context, "Enlace de invitación copiado", Toast.LENGTH_SHORT)
                            .show()
                    }
                    .padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        "Enlace de Invitación (Tocar para copiar)",
                        fontSize = 10.sp,
                        fontFamily = BrandTitleFont,
                        color = Emerald500
                    )
                    Text(
                        invitationUrl,
                        fontSize = 11.sp,
                        color = Color.White.copy(alpha = 0.6f),
                        fontFamily = FontFamily.Monospace,
                        maxLines = 1
                    )
                }
                Icon(
                    Icons.Filled.ContentCopy,
                    contentDescription = null,
                    tint = Emerald500,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
    }
}

@Composable
fun RoleBadge(role: String) {
    val (label, containerColor, contentColor) = when (role) {
        "owner" -> Triple("Dueño", Emerald500.copy(alpha = 0.15f), Emerald700)
        "co-owner" -> Triple("Co-dueño", Color(0xFF0D9488).copy(alpha = 0.15f), Color(0xFF0F766E))
        "editor" -> Triple("Editor", Color(0xFF2563EB).copy(alpha = 0.15f), Color(0xFF1D4ED8))
        else -> Triple("Visualizador", Color(0xFF6B7280).copy(alpha = 0.15f), Color(0xFF374151))
    }

    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(containerColor)
            .padding(horizontal = 8.dp, vertical = 4.dp)
    ) {
        Text(
            text = label,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            color = contentColor
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InviteMemberDialog(
    onDismiss: () -> Unit,
    onConfirm: (email: String, role: String) -> Unit
) {
    var email by remember { mutableStateOf("") }
    var selectedRole by remember { mutableStateOf("editor") }
    var expandedMenu by remember { mutableStateOf(false) }

    val isEmailValid = email.isNotBlank() && android.util.Patterns.EMAIL_ADDRESS.matcher(email).matches()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Mail, contentDescription = null, tint = Emerald500)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Invitar por Correo", fontFamily = BrandTitleFont, fontSize = 18.sp)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it.trim() },
                    label = { Text("Correo Electrónico") },
                    placeholder = { Text("ejemplo@correo.com") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Emerald500,
                        focusedLabelColor = Emerald500
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                Box(modifier = Modifier.fillMaxWidth()) {
                    OutlinedTextField(
                        value = when (selectedRole) {
                            "co-owner" -> "Co-dueño"
                            "editor" -> "Editor"
                            else -> "Visualizador"
                        },
                        onValueChange = {},
                        label = { Text("Rol") },
                        readOnly = true,
                        trailingIcon = {
                            IconButton(onClick = { expandedMenu = true }) {
                                Icon(Icons.Filled.ArrowDropDown, contentDescription = null)
                            }
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { expandedMenu = true }
                    )

                    DropdownMenu(
                        expanded = expandedMenu,
                        onDismissRequest = { expandedMenu = false },
                        modifier = Modifier.fillMaxWidth(0.9f)
                    ) {
                        DropdownMenuItem(
                            text = { Text("Co-dueño") },
                            onClick = {
                                selectedRole = "co-owner"
                                expandedMenu = false
                            }
                        )
                        DropdownMenuItem(
                            text = { Text("Editor") },
                            onClick = {
                                selectedRole = "editor"
                                expandedMenu = false
                            }
                        )
                        DropdownMenuItem(
                            text = { Text("Visualizador") },
                            onClick = {
                                selectedRole = "viewer"
                                expandedMenu = false
                            }
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(email, selectedRole) },
                enabled = isEmailValid,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Emerald500,
                    disabledContainerColor = Emerald500.copy(alpha = 0.5f)
                ),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text("Enviar Invitación", fontFamily = BrandMediumFont)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", color = MaterialTheme.colorScheme.onSurfaceVariant, fontFamily = BrandMediumFont)
            }
        }
    )
}
