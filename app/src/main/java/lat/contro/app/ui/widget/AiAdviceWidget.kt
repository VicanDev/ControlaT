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
import lat.contro.app.MainActivity

class AiAdviceWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = AiAdviceWidget()
}

class AiAdviceWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val intentApp = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
                action = "lat.contro.app.OPEN_AI_CHAT"
            }
            
            Box(
                modifier = GlanceModifier
                    .fillMaxSize()
                    .background(Color(0xFF0F172A).copy(alpha = 0.9f))
                    .padding(8.dp)
                    .clickable(actionStartActivity(intentApp)),
                contentAlignment = Alignment.CenterStart
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(text = "🤖", style = TextStyle(fontSize = 18.sp))
                    Spacer(modifier = GlanceModifier.width(8.dp))
                    Column {
                        Text(
                            text = "Agente Financiero",
                            style = TextStyle(color = ColorProvider(day = Color(0xFF10B981), night = Color(0xFF10B981)), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        )
                        Text(
                            text = "Todo marcha excelente con tus finanzas.",
                            style = TextStyle(color = ColorProvider(day = Color.White, night = Color.White), fontSize = 12.sp)
                        )
                    }
                }
            }
        }
    }
}
