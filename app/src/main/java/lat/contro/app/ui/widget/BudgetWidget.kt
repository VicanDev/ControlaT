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
import lat.contro.app.di.WidgetEntryPoint
import java.time.LocalDate

class BudgetWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = BudgetWidget()
}

class BudgetWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val currentMonth = LocalDate.now().toString().substring(0, 7)
        var totalBudget = 0.0
        var totalSpent = 0.0
        var percentage = 0

        try {
            val entryPoint = EntryPointAccessors.fromApplication(context, WidgetEntryPoint::class.java)
            val session = SupabaseClient.client.auth.currentSessionOrNull()
            if (session != null) {
                val (budget, spent) = entryPoint.budgetRepository().getBudgetsSummaryOnce(currentMonth)
                totalBudget = budget
                totalSpent = spent
                percentage = if (totalBudget > 0) ((totalSpent / totalBudget) * 100).toInt() else 0
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }

        val hasBudget = totalBudget > 0
        val statusText = if (hasBudget) {
            "$percentage% consumido (S/ ${totalSpent.toInt()} / S/ ${totalBudget.toInt()})"
        } else {
            "Configura tu presupuesto mensual"
        }

        val barColor = when {
            percentage >= 100 -> Color(0xFFEF4444) // Rojo
            percentage >= 80 -> Color(0xFFF59E0B)  // Ámbar
            else -> Color(0xFF10B981)              // Verde esmeralda
        }

        provideContent {
            val intentApp = Intent(context, MainActivity::class.java).apply {
                action = "lat.contro.app.OPEN_BUDGETS"
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            }

            Box(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(Color(0xFF0F172A).copy(alpha = 0.85f))
                    .padding(16.dp)
                    .clickable(actionStartActivity(intentApp))
            ) {
                Column(modifier = GlanceModifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
                    Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "Presupuesto Mensual",
                            style = TextStyle(color = ColorProvider(day = Color.White.copy(alpha = 0.7f), night = Color.White.copy(alpha = 0.7f)), fontSize = 13.sp)
                        )
                        Spacer(modifier = GlanceModifier.defaultWeight())
                        if (hasBudget) {
                            Text(
                                text = "$percentage%",
                                style = TextStyle(color = ColorProvider(day = barColor, night = barColor), fontSize = 14.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    }

                    Spacer(modifier = GlanceModifier.height(8.dp))

                    // Barra de progreso calculada
                    Box(
                        modifier = GlanceModifier
                            .fillMaxWidth()
                            .height(10.dp)
                            .background(Color.White.copy(alpha = 0.1f))
                    ) {
                        if (hasBudget) {
                            Box(
                                modifier = GlanceModifier
                                    .fillMaxHeight()
                                    .fillMaxWidth()
                                    .background(barColor)
                            ) {}
                        }
                    }

                    Spacer(modifier = GlanceModifier.height(8.dp))

                    Text(
                        text = statusText,
                        style = TextStyle(color = ColorProvider(day = Color.White, night = Color.White), fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    )
                }
            }
        }
    }
}

