package lat.contro.app.ui.reminders

import android.app.TimePickerDialog
import android.os.Build
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.Reminder
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.auth.BrandTitleFont
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RemindersScreen(
    onNavigateBack: () -> Unit,
    viewModel: RemindersViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val reminders by viewModel.reminders.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()

    var showAddDialog by remember { mutableStateOf(false) }
    var editingReminder by remember { mutableStateOf<Reminder?>(null) }

    var hasNotificationPermission by remember {
        mutableStateOf(
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                androidx.core.content.ContextCompat.checkSelfPermission(
                    context,
                    android.Manifest.permission.POST_NOTIFICATIONS
                ) == android.content.pm.PackageManager.PERMISSION_GRANTED
            } else {
                true
            }
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        hasNotificationPermission = isGranted
        if (!isGranted) {
            Toast.makeText(
                context,
                "El permiso de notificaciones es requerido para mostrar los recordatorios 🔔",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    // Trigger permission request when entering screen
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission) {
            permissionLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { Text("Recordatorios y Alertas", fontFamily = BrandMediumFont, color = Color.White) },
                navigationIcon = {
                    IconButton(onClick = onNavigateBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Volver",
                            tint = Color.White
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color.Transparent,
                    titleContentColor = Color.White
                )
            )
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission) {
                        permissionLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                    } else {
                        editingReminder = null
                        showAddDialog = true
                    }
                },
                containerColor = Emerald500,
                contentColor = Color.White,
                shape = CircleShape
            ) {
                Icon(Icons.Default.Add, contentDescription = "Añadir Recordatorio")
            }
        }
    ) { paddingValues ->
        AuroraBackground {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
        ) {
            if (isLoading) {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth().align(Alignment.TopCenter),
                    color = Emerald500
                )
            }

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // 1. Permission Alert Card (if missing)
                if (!hasNotificationPermission && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    item {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { permissionLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS) },
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2)), // Light Red
                            border = BorderStroke(1.2.dp, Color(0xFFFCA5A5))
                        ) {
                            Row(
                                modifier = Modifier.padding(16.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = Icons.Default.NotificationsOff,
                                    contentDescription = null,
                                    tint = Color(0xFFEF4444),
                                    modifier = Modifier.size(32.dp)
                                )
                                Spacer(modifier = Modifier.width(16.dp))
                                Column {
                                    Text(
                                        "Permiso Desactivado ⚠️",
                                        fontFamily = BrandTitleFont,
                                        fontSize = 14.sp,
                                        color = Color(0xFF991B1B)
                                    )
                                    Text(
                                        "Toca aquí para permitir que la aplicación te notifique en tus horarios configurados.",
                                        fontSize = 11.sp,
                                        fontFamily = BrandNormalFont,
                                        color = Color(0xFFB91C1C)
                                    )
                                }
                            }
                        }
                    }
                }

                // 2. Preset Templates Header
                item {
                    Text(
                        text = "Plantillas Rápidas",
                        fontFamily = BrandMediumFont,
                        fontSize = 14.sp,
                        color = Color.White.copy(alpha = 0.8f)
                    )
                }

                // 3. Preset Templates Cards
                item {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(bottom = 8.dp)
                    ) {
                        PresetTemplateCard(
                            title = "Gasto Diario",
                            subtitle = "8:00 PM todos los días",
                            icon = Icons.Default.Edit,
                            color = Color(0xFF3B82F6), // Blue
                            modifier = Modifier.weight(1f),
                            onClick = {
                                viewModel.addTemplateReminder("daily_spend")
                                Toast.makeText(context, "Plantilla de Gasto Diario añadida", Toast.LENGTH_SHORT).show()
                            }
                        )
                        PresetTemplateCard(
                            title = "Presupuestos",
                            subtitle = "Dom 10:00 AM",
                            icon = Icons.Default.PieChart,
                            color = Color(0xFF10B981), // Emerald
                            modifier = Modifier.weight(1f),
                            onClick = {
                                viewModel.addTemplateReminder("budget_alert")
                                Toast.makeText(context, "Plantilla de Presupuestos añadida", Toast.LENGTH_SHORT).show()
                            }
                        )
                        PresetTemplateCard(
                            title = "Deudas",
                            subtitle = "Lun 9:00 AM",
                            icon = Icons.Default.Notifications,
                            color = Color(0xFFF59E0B), // Amber
                            modifier = Modifier.weight(1f),
                            onClick = {
                                viewModel.addTemplateReminder("debt_alert")
                                Toast.makeText(context, "Plantilla de Deudas añadida", Toast.LENGTH_SHORT).show()
                            }
                        )
                    }
                }

                // 4. Configured Reminders Header
                item {
                    Text(
                        text = "Tus Recordatorios",
                        fontFamily = BrandMediumFont,
                        fontSize = 14.sp,
                        color = Color.White.copy(alpha = 0.8f)
                    )
                }

                if (reminders.isEmpty()) {
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(18.dp),
                            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
                            border = BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f))
                        ) {
                            Column(
                                modifier = Modifier
                                    .padding(24.dp)
                                    .fillMaxWidth(),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Icon(
                                    imageVector = Icons.Default.NotificationsActive,
                                    contentDescription = null,
                                    tint = Color.White.copy(alpha = 0.5f),
                                    modifier = Modifier.size(48.dp)
                                )
                                Spacer(modifier = Modifier.height(12.dp))
                                Text(
                                    "Sin Recordatorios",
                                    fontFamily = BrandTitleFont,
                                    fontSize = 15.sp,
                                    color = Color.White
                                )
                                Text(
                                    "Agrega recordatorios personalizados con el botón '+' o utiliza las plantillas rápidas.",
                                    fontSize = 12.sp,
                                    fontFamily = BrandNormalFont,
                                    color = Color.White.copy(alpha = 0.7f),
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                } else {
                    items(reminders, key = { it.id }) { reminder ->
                        ReminderItemRow(
                            reminder = reminder,
                            onToggle = { viewModel.toggleReminderActiveState(reminder) },
                            onEdit = {
                                editingReminder = reminder
                                showAddDialog = true
                            },
                            onDelete = { viewModel.deleteReminder(reminder.id) }
                        )
                    }
                }

                item {
                    Spacer(modifier = Modifier.height(100.dp))
                }
            }

            if (showAddDialog) {
                AddEditReminderDialog(
                    reminder = editingReminder,
                    onDismiss = { showAddDialog = false },
                    onSave = { updatedReminder ->
                        viewModel.upsertReminder(updatedReminder)
                        showAddDialog = false
                    }
                )
            }
        }
        }
    }
}

@Composable
fun PresetTemplateCard(
    title: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    color: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Card(
        modifier = modifier
            .height(100.dp)
            .clickable { onClick() },
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        border = BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(10.dp),
            verticalArrangement = Arrangement.SpaceBetween,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(color.copy(alpha = 0.12f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = color,
                    modifier = Modifier.size(18.dp)
                )
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = title,
                    fontSize = 11.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = subtitle,
                    fontSize = 8.5.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.6f),
                    textAlign = TextAlign.Center
                )
            }
        }
    }
}

@Composable
fun ReminderItemRow(
    reminder: Reminder,
    onToggle: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit
) {
    val styleColors = when (reminder.type) {
        "daily_spend" -> Pair(Color(0xFF3B82F6), Color(0xFFEFF6FF))
        "budget_alert" -> Pair(Color(0xFF10B981), Color(0xFFECFDF5))
        "debt_alert" -> Pair(Color(0xFFF59E0B), Color(0xFFFEF3C7))
        else -> Pair(Color(0xFF8B5CF6), Color(0xFFF5F3FF)) // Custom
    }

    val typeIcon = when (reminder.type) {
        "daily_spend" -> Icons.Default.Edit
        "budget_alert" -> Icons.Default.PieChart
        "debt_alert" -> Icons.Default.Notifications
        else -> Icons.Default.Alarm
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp)),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        border = BorderStroke(1.2.dp, if (reminder.isActive) styleColors.first.copy(alpha = 0.4f) else Color.White.copy(alpha = 0.15f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (reminder.isActive) styleColors.second else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.05f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = typeIcon,
                            contentDescription = null,
                            tint = if (reminder.isActive) styleColors.first else Color.Gray,
                            modifier = Modifier.size(20.dp)
                        )
                    }

                    Spacer(modifier = Modifier.width(12.dp))

                    Column {
                        Text(
                            text = reminder.title,
                            fontFamily = BrandTitleFont,
                            fontSize = 14.sp,
                            color = if (reminder.isActive) Color.White else Color.White.copy(alpha = 0.5f)
                        )
                        Text(
                            text = reminder.message,
                            fontSize = 11.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.7f),
                            maxLines = 1
                        )
                    }
                }

                Switch(
                    checked = reminder.isActive,
                    onCheckedChange = { onToggle() },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = Color.White,
                        checkedTrackColor = Emerald500
                    )
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            Divider(color = Color.White.copy(alpha = 0.05f))

            Spacer(modifier = Modifier.height(8.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.AccessTime,
                        contentDescription = null,
                        tint = Color.White.copy(alpha = 0.5f),
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = reminder.time,
                        fontSize = 13.sp,
                        fontFamily = BrandTitleFont,
                        color = Color.White
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    VerticalDivider(modifier = Modifier.height(14.dp).padding(horizontal = 4.dp), color = Color.White.copy(alpha = 0.2f))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = formatDaysOfWeek(reminder.daysOfWeek),
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        color = Color.White.copy(alpha = 0.7f)
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    IconButton(
                        onClick = onEdit,
                        modifier = Modifier.size(28.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Edit,
                            contentDescription = "Editar",
                            tint = Color.White.copy(alpha = 0.5f),
                            modifier = Modifier.size(16.dp)
                        )
                    }
                    IconButton(
                        onClick = onDelete,
                        modifier = Modifier.size(28.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Delete,
                            contentDescription = "Eliminar",
                            tint = Color(0xFFEF4444).copy(alpha = 0.8f),
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun AddEditReminderDialog(
    reminder: Reminder?,
    onDismiss: () -> Unit,
    onSave: (Reminder) -> Unit
) {
    val context = LocalContext.current
    var title by remember { mutableStateOf(reminder?.title ?: "") }
    var message by remember { mutableStateOf(reminder?.message ?: "") }
    var time by remember { mutableStateOf(reminder?.time ?: "20:00") }
    var selectedType by remember { mutableStateOf(reminder?.type ?: "custom") }

    val daysSet = remember {
        mutableStateListOf<Int>().apply {
            reminder?.daysOfWeek?.split(",")?.filter { it.isNotEmpty() }?.map { it.toInt() }?.let {
                addAll(it)
            }
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                if (reminder == null) "Nuevo Recordatorio 🔔" else "Editar Recordatorio ✏️",
                fontFamily = BrandTitleFont
            )
        },
        text = {
            Column(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Título") },
                    placeholder = { Text("Ej: Registrar gastos") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Emerald500,
                        focusedLabelColor = Emerald500
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = message,
                    onValueChange = { message = it },
                    label = { Text("Mensaje") },
                    placeholder = { Text("Ej: Recuerda ingresar las compras de hoy") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Emerald500,
                        focusedLabelColor = Emerald500
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                // Time picker button
                OutlinedCard(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            val timeParts = time.split(":")
                            val currentHour = timeParts.getOrNull(0)?.toIntOrNull() ?: 20
                            val currentMinute = timeParts.getOrNull(1)?.toIntOrNull() ?: 0
                            TimePickerDialog(
                                context,
                                { _, hour, minute ->
                                    time = String.format("%02d:%02d", hour, minute)
                                },
                                currentHour,
                                currentMinute,
                                true
                            ).show()
                        },
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Hora Programada", fontFamily = BrandMediumFont, fontSize = 13.sp)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = time,
                                color = Emerald500,
                                fontWeight = FontWeight.Bold,
                                fontSize = 16.sp
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Icon(Icons.Default.AccessTime, contentDescription = null, tint = Emerald500, modifier = Modifier.size(18.dp))
                        }
                    }
                }

                // Days Selection (L M X J V S D)
                Column {
                    Text(
                        "Días de la Semana (Vacío = Diario)",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.8f)
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        val days = listOf("L", "M", "M", "J", "V", "S", "D")
                        for (i in 1..7) {
                            val isSelected = daysSet.contains(i)
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(if (isSelected) Emerald500 else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.05f))
                                    .border(
                                        1.dp,
                                        if (isSelected) Emerald500 else Color.Gray.copy(alpha = 0.2f),
                                        CircleShape
                                    )
                                    .clickable {
                                        if (isSelected) daysSet.remove(i) else daysSet.add(i)
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = days[i - 1],
                                    color = if (isSelected) Color.White else MaterialTheme.colorScheme.onSurface,
                                    fontSize = 11.sp,
                                    fontFamily = BrandTitleFont
                                )
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    if (title.isBlank() || message.isBlank()) {
                        Toast.makeText(context, "Por favor completa todos los campos", Toast.LENGTH_SHORT).show()
                        return@Button
                    }
                    val daysStr = daysSet.sorted().joinToString(",")
                    val newReminder = Reminder(
                        id = reminder?.id ?: UUID.randomUUID().toString(),
                        userId = reminder?.userId ?: "",
                        title = title,
                        message = message,
                        time = time,
                        daysOfWeek = daysStr,
                        isActive = reminder?.isActive ?: true,
                        type = selectedType,
                        createdAt = reminder?.createdAt ?: java.time.Instant.now().toString()
                    )
                    onSave(newReminder)
                },
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text("Guardar", fontFamily = BrandMediumFont)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", color = MaterialTheme.colorScheme.onSurfaceVariant, fontFamily = BrandMediumFont)
            }
        }
    )
}

private fun formatDaysOfWeek(daysStr: String): String {
    if (daysStr.isEmpty()) return "Todos los días 🔁"
    val days = daysStr.split(",").mapNotNull { it.toIntOrNull() }
    if (days.size == 7) return "Todos los días 🔁"
    if (days.size == 5 && days.contains(1) && days.contains(2) && days.contains(3) && days.contains(4) && days.contains(5)) return "Lunes a Viernes 💼"
    if (days.size == 2 && days.contains(6) && days.contains(7)) return "Fines de semana 🎉"

    val dayNames = listOf("Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom")
    return days.sorted().map { dayNames[it - 1] }.joinToString(", ")
}

private fun borderStroke(width: androidx.compose.ui.unit.Dp, color: Color) =
    androidx.compose.foundation.BorderStroke(width, color)
