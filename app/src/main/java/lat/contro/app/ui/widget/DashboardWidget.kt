package lat.contro.app.ui.widget

import android.content.Context
import android.content.Intent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.layout.*
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import dagger.hilt.android.EntryPointAccessors
import io.github.jan.supabase.auth.auth
import lat.contro.app.MainActivity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.di.WidgetEntryPoint
import java.util.Locale

class DashboardWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = DashboardWidget()
}

/**
 * Widget de Saldo Total y Acciones Rápidas (Fase 4)
 * Permite ver el balance actual y registrar gastos, ingresos o abrir el asistente IA con un solo toque.
 */
class DashboardWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        var totalBalance = 0.0
        var mainCurrency = "PEN"

        try {
            val entryPoint = EntryPointAccessors.fromApplication(context, WidgetEntryPoint::class.java)
            val session = SupabaseClient.client.auth.currentSessionOrNull()
            if (session != null) {
                val accounts = entryPoint.accountRepository().getAllAccountsOnce()
                totalBalance = accounts.sumOf { it.balance ?: 0.0 }
                if (accounts.isNotEmpty()) {
                    mainCurrency = accounts.firstOrNull()?.currency ?: "PEN"
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }

        val currencySymbol = if (mainCurrency == "USD") "$" else "S/"
        val balanceFormatted = String.format(Locale.getDefault(), "$currencySymbol %.2f", totalBalance)

        provideContent {
            val intentExpense = Intent(context, MainActivity::class.java).apply {
                action = "lat.contro.app.ADD_EXPENSE"
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            }
            val intentIncome = Intent(context, MainActivity::class.java).apply {
                action = "lat.contro.app.ADD_INCOME"
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            }
            val intentAi = Intent(context, MainActivity::class.java).apply {
                action = "lat.contro.app.OPEN_AI_CHAT"
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            }
            val intentOpenApp = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            }

            Box(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(Color(0xFF0B1120)) // Dark Slate 950
                    .cornerRadius(18.dp)
                    .padding(14.dp)
            ) {
                Column(modifier = GlanceModifier.fillMaxSize()) {
                    // Header con Logo/Nombre
                    Row(
                        modifier = GlanceModifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Mi Balance Total",
                            style = TextStyle(
                                color = ColorProvider(day = Color(0xFF94A3B8), night = Color(0xFF94A3B8)),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium
                            ),
                            modifier = GlanceModifier.clickable(actionStartActivity(intentOpenApp))
                        )
                    }

                    Spacer(modifier = GlanceModifier.height(4.dp))

                    // Saldo Grande
                    Text(
                        text = balanceFormatted,
                        style = TextStyle(
                            color = ColorProvider(day = Color.White, night = Color.White),
                            fontSize = 26.sp,
                            fontWeight = FontWeight.Bold
                        ),
                        modifier = GlanceModifier.clickable(actionStartActivity(intentOpenApp))
                    )

                    Spacer(modifier = GlanceModifier.defaultWeight())

                    // Fila de 4 Acciones Rápidas
                    Row(
                        modifier = GlanceModifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // Botón - Gasto
                        Box(
                            modifier = GlanceModifier
                                .defaultWeight()
                                .background(Color(0xFFEF4444).copy(alpha = 0.18f))
                                .cornerRadius(12.dp)
                                .padding(vertical = 8.dp)
                                .clickable(actionStartActivity(intentExpense)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "- Gasto",
                                style = TextStyle(
                                    color = ColorProvider(day = Color(0xFFF87171), night = Color(0xFFF87171)),
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp
                                )
                            )
                        }

                        Spacer(modifier = GlanceModifier.width(6.dp))

                        // Botón + Ingreso
                        Box(
                            modifier = GlanceModifier
                                .defaultWeight()
                                .background(Color(0xFF10B981).copy(alpha = 0.18f))
                                .cornerRadius(12.dp)
                                .padding(vertical = 8.dp)
                                .clickable(actionStartActivity(intentIncome)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "+ Ingreso",
                                style = TextStyle(
                                    color = ColorProvider(day = Color(0xFF34D399), night = Color(0xFF34D399)),
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp
                                )
                            )
                        }


                        Spacer(modifier = GlanceModifier.width(6.dp))

                        // Botón 🤖 Asistente IA
                        Box(
                            modifier = GlanceModifier
                                .defaultWeight()
                                .background(Color(0xFF06B6D4).copy(alpha = 0.18f))
                                .cornerRadius(12.dp)
                                .padding(vertical = 8.dp)
                                .clickable(actionStartActivity(intentAi)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "🤖 IA",
                                style = TextStyle(
                                    color = ColorProvider(day = Color(0xFF22D3EE), night = Color(0xFF22D3EE)),
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp
                                )
                            )
                        }
                    }
                }
            }
        }
    }
}
