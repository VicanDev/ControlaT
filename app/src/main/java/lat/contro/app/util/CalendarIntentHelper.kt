package lat.contro.app.util

import android.content.Context
import android.content.Intent
import android.provider.CalendarContract
import android.widget.Toast
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtType
import lat.contro.app.domain.model.Subscription
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale

object CalendarIntentHelper {

    fun openCalendarForDate(
        context: Context,
        title: String,
        description: String,
        date: LocalDate
    ) {
        try {
            val epochMillis = date.atStartOfDay(ZoneId.systemDefault())
                .toInstant()
                .toEpochMilli()

            val intent = Intent(Intent.ACTION_INSERT).apply {
                data = CalendarContract.Events.CONTENT_URI
                putExtra(CalendarContract.Events.TITLE, title)
                putExtra(CalendarContract.Events.DESCRIPTION, description)
                putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, epochMillis)
                putExtra(CalendarContract.EXTRA_EVENT_END_TIME, epochMillis + (60 * 60 * 1000))
                putExtra(CalendarContract.Events.ALL_DAY, true)
            }
            context.startActivity(intent)
        } catch (e: Exception) {
            Toast.makeText(context, "No se pudo abrir la app de calendario", Toast.LENGTH_SHORT).show()
        }
    }

    fun openCalendarForDebt(context: Context, debt: Debt) {
        val rawDate = debt.dueDate
        if (rawDate.isNullOrBlank()) {
            Toast.makeText(context, "Esta deuda no tiene fecha de vencimiento", Toast.LENGTH_SHORT).show()
            return
        }
        val date = try {
            LocalDate.parse(rawDate.take(10))
        } catch (e: Exception) {
            Toast.makeText(context, "Fecha no válida", Toast.LENGTH_SHORT).show()
            return
        }

        val action = if (debt.type == DebtType.PAYABLE) "Pagar a" else "Cobrar a"
        val title = "[ControlaT] $action ${debt.person}"
        val remaining = debt.totalAmount - debt.paidAmount
        val currency = debt.currency ?: "PEN"
        val desc = "Concepto: ${debt.description ?: "Sin notas"}\n" +
                "Monto pendiente: $currency ${String.format(Locale.US, "%,.2f", remaining)}\n" +
                "Monto total: $currency ${String.format(Locale.US, "%,.2f", debt.totalAmount)}\n" +
                "Registrado en ControlaT"

        openCalendarForDate(context, title, desc, date)
    }

    fun openCalendarForSubscription(context: Context, sub: Subscription) {
        val today = LocalDate.now()
        val nextDate = try {
            if (!sub.nextPaymentDate.isNullOrBlank()) {
                LocalDate.parse(sub.nextPaymentDate.take(10))
            } else {
                val day = sub.billingDay.coerceIn(1, 28)
                if (sub.frequency == "yearly" && sub.billingMonth != null) {
                    val month = sub.billingMonth.coerceIn(1, 12)
                    var target = LocalDate.of(today.year, month, day)
                    if (target.isBefore(today)) {
                        target = target.plusYears(1)
                    }
                    target
                } else {
                    var target = LocalDate.of(today.year, today.month, day)
                    if (target.isBefore(today)) {
                        target = target.plusMonths(1)
                    }
                    target
                }
            }
        } catch (e: Exception) {
            today
        }

        val title = "[ControlaT] Pago Recurrente: ${sub.description}"
        val desc = "Monto: ${sub.currency} ${String.format(Locale.US, "%,.2f", sub.amount)}\n" +
                "Frecuencia: ${if (sub.frequency == "yearly") "Anual" else "Mensual"}\n" +
                "Categoría: ${sub.category?.name ?: "General"}\n" +
                "Registrado en ControlaT"

        openCalendarForDate(context, title, desc, nextDate)
    }
}
