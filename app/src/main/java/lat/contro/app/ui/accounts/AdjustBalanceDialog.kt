package lat.contro.app.ui.accounts

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.theme.*
import java.text.NumberFormat
import java.util.Locale

private val Slate950 = Color(0xFF020617)
private val Slate900 = Color(0xFF0F172A)
private val Slate800 = Color(0xFF1E293B)
private val Emerald500 = Color(0xFF10B981)
private val Rose500 = Color(0xFFEF4444)
private val Amber500 = Color(0xFFF59E0B)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdjustBalanceDialog(
    account: Account,
    onDismiss: () -> Unit,
    onConfirm: (newBalance: Double) -> Unit
) {
    val currentBalance = account.balance ?: 0.0
    val currencyCode = account.currency ?: "PEN"
    val currencySymbol = remember(currencyCode) { AppCurrencies.findByCode(currencyCode).symbol }

    val formatter = remember(currencyCode) {
        val format = NumberFormat.getCurrencyInstance(Locale("es", "PE"))
        format.currency = java.util.Currency.getInstance(currencyCode)
        format
    }

    var newBalanceText by remember { mutableStateOf(if (currentBalance != 0.0) currentBalance.toString() else "") }

    val newBalance = newBalanceText.toDoubleOrNull()
    val isValid = newBalance != null
    val difference = if (isValid) (newBalance!! - currentBalance) else 0.0
    val isIncrease = difference > 0.001
    val isDecrease = difference < -0.001
    val isUnchanged = kotlin.math.abs(difference) <= 0.001

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Card(
            modifier = Modifier
                .fillMaxWidth(0.92f)
                .padding(vertical = 16.dp)
                .clip(RoundedCornerShape(24.dp))
                .border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(24.dp)),
            colors = CardDefaults.cardColors(containerColor = Slate900),
            shape = RoundedCornerShape(24.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(20.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Cabecera del Diálogo
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "Ajustar Saldo",
                            fontFamily = BrandTitleFont,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text(
                            text = account.name,
                            fontFamily = BrandMediumFont,
                            fontSize = 12.sp,
                            color = Amber500
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier.size(32.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Cerrar",
                            tint = Color.White.copy(alpha = 0.6f)
                        )
                    }
                }

                // Banner Informativo (Explicación del propósito del ajuste)
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Emerald500.copy(alpha = 0.08f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, Emerald500.copy(alpha = 0.2f), RoundedCornerShape(16.dp))
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Default.Info,
                            contentDescription = null,
                            tint = Emerald500,
                            modifier = Modifier.size(20.dp)
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                text = "¿Para qué sirve el Ajuste de Saldo?",
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = Emerald500
                            )
                            Text(
                                text = "Si no registraste gastos pasados y tu saldo en la app no coincide con el banco, ingresa aquí cuánto dinero tienes hoy.",
                                fontFamily = BrandNormalFont,
                                fontSize = 11.sp,
                                color = Color.White.copy(alpha = 0.8f),
                                lineHeight = 16.sp
                            )
                            Text(
                                text = "🔒 Se creará un movimiento de calibración con fecha de hoy para no alterar tus reportes históricos.",
                                fontFamily = BrandMediumFont,
                                fontSize = 10.sp,
                                color = Emerald500.copy(alpha = 0.9f)
                            )
                        }
                    }
                }

                // Saldo Actual en la App (Solo lectura)
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Slate950.copy(alpha = 0.6f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(16.dp))
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(
                            text = "SALDO ACTUAL EN LA APP",
                            fontFamily = BrandMediumFont,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.4f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = formatter.format(currentBalance),
                            fontFamily = BrandTitleFont,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }
                }

                // Input de Nuevo Saldo Real en Banco
                OutlinedTextField(
                    value = newBalanceText,
                    onValueChange = { newBalanceText = it },
                    label = { Text("Nuevo Saldo Real en Banco ($currencySymbol)", fontFamily = BrandMediumFont) },
                    placeholder = { Text("0.00", fontFamily = BrandNormalFont) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = Slate800,
                        unfocusedContainerColor = Slate800.copy(alpha = 0.5f),
                        focusedBorderColor = Amber500,
                        unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedLabelColor = Amber500,
                        unfocusedLabelColor = Color.White.copy(alpha = 0.6f),
                        cursorColor = Amber500
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                // Tarjeta de Diferencia en Vivo
                if (isValid) {
                    val badgeBg = when {
                        isIncrease -> Emerald500.copy(alpha = 0.12f)
                        isDecrease -> Rose500.copy(alpha = 0.12f)
                        else -> Slate800.copy(alpha = 0.5f)
                    }
                    val badgeBorder = when {
                        isIncrease -> Emerald500.copy(alpha = 0.3f)
                        isDecrease -> Rose500.copy(alpha = 0.3f)
                        else -> Color.White.copy(alpha = 0.08f)
                    }
                    val badgeColor = when {
                        isIncrease -> Emerald500
                        isDecrease -> Rose500
                        else -> Color.White.copy(alpha = 0.6f)
                    }

                    Card(
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = badgeBg),
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, badgeBorder, RoundedCornerShape(16.dp))
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = when {
                                        isIncrease -> "Se registrará un Ingreso de Ajuste"
                                        isDecrease -> "Se registrará un Gasto de Ajuste"
                                        else -> "El saldo no tiene cambios"
                                    },
                                    fontFamily = BrandMediumFont,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = badgeColor
                                )
                                Text(
                                    text = when {
                                        isIncrease -> "Compensación de ingresos no registrados"
                                        isDecrease -> "Compensación de gastos no registrados"
                                        else -> "El valor ingresado es idéntico al actual"
                                    },
                                    fontFamily = BrandNormalFont,
                                    fontSize = 10.sp,
                                    color = Color.White.copy(alpha = 0.6f)
                                )
                            }
                            Text(
                                text = when {
                                    isIncrease -> "+${formatter.format(difference)}"
                                    isDecrease -> "-${formatter.format(kotlin.math.abs(difference))}"
                                    else -> formatter.format(0.0)
                                },
                                fontFamily = BrandTitleFont,
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                color = badgeColor
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                // Botones de Acción
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    OutlinedButton(
                        onClick = onDismiss,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp),
                        border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.2f)),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)
                    ) {
                        Text("Cancelar", fontFamily = BrandMediumFont)
                    }

                    Button(
                        onClick = {
                            if (newBalance != null) {
                                onConfirm(newBalance)
                            }
                        },
                        enabled = isValid && !isUnchanged,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Amber500,
                            contentColor = Slate950,
                            disabledContainerColor = Slate800,
                            disabledContentColor = Color.White.copy(alpha = 0.3f)
                        )
                    ) {
                        Icon(Icons.Default.Tune, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Aplicar", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}
