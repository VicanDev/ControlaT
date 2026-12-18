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
import lat.contro.app.data.repository.BudgetRepository
import lat.contro.app.di.WidgetEntryPoint
import lat.contro.app.domain.model.DebtStatus
import java.util.Locale

class DebtRadarWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = DebtRadarWidget()
}

class DebtRadarWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        var totalPendingDebts = 0.0
        var pendingCount = 0

        try {
            val entryPoint = EntryPointAccessors.fromApplication(context, WidgetEntryPoint::class.java)
            val session = SupabaseClient.client.auth.currentSessionOrNull()
            if (session != null) {
                val debts = entryPoint.debtRepository().getAllDebtsOnce()
                val activeDebts = debts.filter { it.status != DebtStatus.PAID }
                pendingCount = activeDebts.size
                totalPendingDebts = activeDebts.sumOf { debt ->
                    val remaining = debt.totalAmount - debt.paidAmount
                    BudgetRepository.convertAmount(if (remaining > 0) remaining else 0.0, debt.currency ?: "PEN", "PEN")
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }

        val pendingFormatted = if (pendingCount > 0) {
            String.format(Locale.getDefault(), "S/ %.2f", totalPendingDebts)
        } else {
            "S/ 0.00 (Al día 🎉)"
        }

        provideContent {
            val intentApp = Intent(context, MainActivity::class.java).apply {
                action = "lat.contro.app.OPEN_DEBTS"
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            }

            Box(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(Color(0xFF0F172A).copy(alpha = 0.85f))
                    .padding(16.dp)
                    .clickable(actionStartActivity(intentApp))
            ) {
                Column(modifier = GlanceModifier.fillMaxSize()) {
                    Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "Radar de Deudas",
                            style = TextStyle(color = ColorProvider(day = Color.White.copy(alpha = 0.7f), night = Color.White.copy(alpha = 0.7f)), fontSize = 13.sp)
                        )
                        Spacer(modifier = GlanceModifier.defaultWeight())
                        Text(
                            text = "$pendingCount pendientes",
                            style = TextStyle(color = ColorProvider(day = Color.White.copy(alpha = 0.5f), night = Color.White.copy(alpha = 0.5f)), fontSize = 11.sp)
                        )
                    }

                    Spacer(modifier = GlanceModifier.height(10.dp))

                    Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(text = if (pendingCount > 0) "🔴" else "🟢", style = TextStyle(fontSize = 14.sp))
                        Spacer(modifier = GlanceModifier.width(8.dp))
                        Text(text = "Por pagar:", style = TextStyle(color = ColorProvider(day = Color.White, night = Color.White), fontSize = 13.sp))
                        Spacer(modifier = GlanceModifier.defaultWeight())
                        val amountColor = if (pendingCount > 0) Color(0xFFEF4444) else Color(0xFF10B981)
                        Text(
                            text = pendingFormatted,
                            style = TextStyle(
                                color = ColorProvider(day = amountColor, night = amountColor),
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                        )
                    }
                }
            }
        }
    }
}

