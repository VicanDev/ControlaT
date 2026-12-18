package lat.contro.app.util

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtType
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStreamWriter
import java.nio.charset.StandardCharsets
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.ui.stats.AccountShare
import lat.contro.app.ui.stats.CategoryShare
import lat.contro.app.ui.stats.StatsMetrics

object ExportHelper {

    fun generateTransactionsCsv(
        context: Context,
        transactions: List<Transaction>,
        accounts: List<Account>,
        categories: List<Category>,
        fileName: String
    ): Uri? {
        return try {
            val exportsDir = File(context.cacheDir, "exports")
            if (!exportsDir.exists()) {
                exportsDir.mkdirs()
            }

            val file = File(exportsDir, "$fileName.csv")
            val fos = FileOutputStream(file)
            // Agregamos el BOM de UTF-8 para que Excel abra correctamente los caracteres especiales (tildes, eñes)
            fos.write(239)
            fos.write(187)
            fos.write(191)
            
            val writer = OutputStreamWriter(fos, StandardCharsets.UTF_8)

            // Cabeceras
            writer.write("Fecha,Tipo,Monto,Moneda,Descripción,Categoría,Cuenta,Comprobante,Número Comprobante,RUC/Razón Social\n")

            transactions.forEach { tx ->
                val type = if (tx.mirrorOf != null) "TRANSFERENCIA" else if (tx.type == TransactionType.INCOME) "INGRESO" else "GASTO"
                val amount = "%.2f".format(java.util.Locale.US, tx.amount)
                val categoryName = categories.find { it.id == tx.categoryId }?.name ?: "Sin categoría"
                val accountName = accounts.find { it.id == tx.accountId }?.name ?: "Desconocida"
                val docType = if (tx.documentType != null && tx.documentType != "none") tx.documentType else "N/A"
                val docNum = tx.documentNumber ?: ""
                val rucInfo = buildString {
                    if (!tx.ruc.isNullOrBlank()) append(tx.ruc)
                    if (!tx.fiscalSocialReason.isNullOrBlank()) {
                        if (isNotEmpty()) append(" - ")
                        append(tx.fiscalSocialReason)
                    }
                }

                // Escapar campos con comas o comillas
                val escapedDesc = escapeCsvField(tx.description)
                val escapedCategory = escapeCsvField(categoryName)
                val escapedAccount = escapeCsvField(accountName)
                val escapedDocType = escapeCsvField(docType)
                val escapedDocNum = escapeCsvField(docNum)
                val escapedRucInfo = escapeCsvField(rucInfo)

                writer.write("${tx.date},$type,$amount,${tx.currency},$escapedDesc,$escapedCategory,$escapedAccount,$escapedDocType,$escapedDocNum,$escapedRucInfo\n")
            }

            writer.flush()
            writer.close()

            FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    fun shareFile(context: Context, uri: Uri, mimeType: String = "text/csv") {
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(shareIntent, "Compartir reporte con..."))
    }

    private fun escapeCsvField(field: String): String {
        var sanitized = field
        // Blindaje contra CSV Injection (OWASP): Si empieza con =, +, -, @, tab o retorno de carro,
        // anteponer comilla simple para evitar ejecución de fórmulas en Excel/Sheets
        if (sanitized.isNotEmpty() && (
            sanitized.startsWith("=") ||
            sanitized.startsWith("+") ||
            sanitized.startsWith("-") ||
            sanitized.startsWith("@") ||
            sanitized.startsWith("\t") ||
            sanitized.startsWith("\r")
        )) {
            sanitized = "'$sanitized"
        }
        if (sanitized.contains(",") || sanitized.contains("\"") || sanitized.contains("\n") || sanitized.contains("\r")) {
            return "\"${sanitized.replace("\"", "\"\"")}\""
        }
        return sanitized
    }

    fun generateAnalysisPdf(
        context: Context,
        dateRangeText: String,
        metrics: StatsMetrics,
        categoryShares: List<CategoryShare>,
        accountShares: List<AccountShare>,
        currencyCode: String = "PEN",
        fileName: String
    ): Uri? {
        return try {
            val exportsDir = File(context.cacheDir, "exports")
            if (!exportsDir.exists()) exportsDir.mkdirs()

            val file = File(exportsDir, "$fileName.pdf")
            
            val pdfDocument = PdfDocument()
            // A4 Size in points: 595 x 842
            val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
            val page = pdfDocument.startPage(pageInfo)
            val canvas = page.canvas

            val paint = Paint()
            var currentY = 50f
            val marginX = 50f

            // Title
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            paint.textSize = 24f
            paint.color = Color.rgb(15, 23, 42) // Slate900
            canvas.drawText("Auditoría Financiera 360°", marginX, currentY, paint)
            currentY += 30f

            // Date Range
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
            paint.textSize = 14f
            paint.color = Color.rgb(100, 116, 139) // Slate500
            canvas.drawText("Período: $dateRangeText", marginX, currentY, paint)
            currentY += 50f

            // Metrics Summary Section
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            paint.textSize = 18f
            paint.color = Color.rgb(15, 23, 42)
            canvas.drawText("Resumen Ejecutivo", marginX, currentY, paint)
            currentY += 30f

            paint.textSize = 12f
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
            
            val drawMetric = { label: String, amount: Double, y: Float ->
                val formattedAmount = AppCurrencies.format(amount, currencyCode)
                paint.color = Color.rgb(100, 116, 139)
                canvas.drawText(label, marginX, y, paint)
                paint.color = Color.rgb(15, 23, 42)
                paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                canvas.drawText(formattedAmount, marginX + 150f, y, paint)
                paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
            }

            drawMetric("Ingresos Totales:", metrics.currentIncome, currentY)
            currentY += 20f
            drawMetric("Gastos Totales:", metrics.currentExpense, currentY)
            currentY += 20f
            drawMetric("Flujo Neto:", metrics.currentBalance, currentY)
            currentY += 50f

            // Top Categories Section
            if (categoryShares.isNotEmpty()) {
                paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                paint.textSize = 18f
                paint.color = Color.rgb(15, 23, 42)
                canvas.drawText("Gastos por Categoría", marginX, currentY, paint)
                currentY += 30f

                paint.textSize = 12f
                categoryShares.forEach { share ->
                    val formattedAmount = AppCurrencies.format(share.amount, currencyCode)
                    val percentage = "%.1f%%".format(java.util.Locale.US, share.percentage)
                    
                    paint.color = Color.rgb(15, 23, 42)
                    canvas.drawText(share.name, marginX, currentY, paint)
                    canvas.drawText(formattedAmount, marginX + 200f, currentY, paint)
                    paint.color = Color.rgb(100, 116, 139)
                    canvas.drawText(percentage, marginX + 350f, currentY, paint)
                    
                    currentY += 25f
                    // Add new page if we run out of space
                    if (currentY > 780f) {
                        pdfDocument.finishPage(page)
                        // Note: For simplicity in this v1.0, we just stop drawing if it exceeds A4 height
                        // A proper pagination would require loop and state tracking.
                    }
                }
                currentY += 30f
            }

            // Accounts Section
            if (accountShares.isNotEmpty() && currentY < 750f) {
                paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                paint.textSize = 18f
                paint.color = Color.rgb(15, 23, 42)
                canvas.drawText("Gastos por Cuenta", marginX, currentY, paint)
                currentY += 30f

                paint.textSize = 12f
                accountShares.forEach { share ->
                    if (currentY > 780f) return@forEach // Prevent overflow for v1.0
                    
                    val formattedAmount = AppCurrencies.format(share.amount, currencyCode)
                    val percentage = "%.1f%%".format(java.util.Locale.US, share.percentage)
                    
                    paint.color = Color.rgb(15, 23, 42)
                    canvas.drawText(share.name, marginX, currentY, paint)
                    canvas.drawText(formattedAmount, marginX + 200f, currentY, paint)
                    paint.color = Color.rgb(100, 116, 139)
                    canvas.drawText(percentage, marginX + 350f, currentY, paint)
                    
                    currentY += 25f
                }
            }

            // Footer
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.ITALIC)
            paint.textSize = 10f
            paint.color = Color.rgb(148, 163, 184)
            canvas.drawText("Generado por ControlaT App", marginX, 800f, paint)

            pdfDocument.finishPage(page)

            val fos = FileOutputStream(file)
            pdfDocument.writeTo(fos)
            pdfDocument.close()
            fos.close()

            FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    fun generateContextualExcel(
        context: Context,
        title: String,
        subtitle: String,
        transactions: List<Transaction>,
        totalIncome: Double,
        totalExpense: Double,
        currency: String,
        fileName: String
    ): Uri? {
        return try {
            val exportsDir = File(context.cacheDir, "exports")
            if (!exportsDir.exists()) exportsDir.mkdirs()

            val file = File(exportsDir, "$fileName.xls")
            val fos = FileOutputStream(file)
            val writer = OutputStreamWriter(fos, StandardCharsets.UTF_8)

            val formatter = java.text.NumberFormat.getCurrencyInstance(java.util.Locale.forLanguageTag("es-PE"))
            val formattedIncome = formatter.format(totalIncome).replace("PEN", currency)
            val formattedExpense = formatter.format(totalExpense).replace("PEN", currency)
            val netBalance = formatter.format((totalIncome - totalExpense)).replace("PEN", currency)

            val htmlContent = """
                <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
                <head>
                <meta http-equiv="content-type" content="text/plain; charset=UTF-8"/>
                <style>
                    body { font-family: 'Segoe UI', Arial, sans-serif; }
                    .header-title { font-size: 24px; font-weight: bold; color: #ffffff; background-color: #0f172a; padding: 10px; text-align: center; }
                    .header-subtitle { font-size: 16px; color: #94a3b8; background-color: #0f172a; padding: 5px; text-align: center; }
                    .summary-box { font-weight: bold; font-size: 14px; text-align: center; border: 1px solid #334155; }
                    .income { color: #10b981; }
                    .expense { color: #ef4444; }
                    .balance { color: #3b82f6; }
                    table { border-collapse: collapse; width: 100%; }
                    th { background-color: #1e293b; color: #ffffff; font-weight: bold; text-align: center; padding: 8px; border: 1px solid #334155; }
                    td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
                    .number { text-align: right; mso-number-format:"\#\,\#\#0\.00"; }
                </style>
                </head>
                <body>
                    <table>
                        <tr><td colspan="5" class="header-title">REPORTE FINANCIERO CONTROLAT</td></tr>
                        <tr><td colspan="5" class="header-subtitle">$title - $subtitle</td></tr>
                        <tr><td colspan="5"></td></tr>
                        <tr>
                            <td colspan="2" class="summary-box">Ingresos Totales:<br><span class="income">$formattedIncome</span></td>
                            <td colspan="2" class="summary-box">Egresos Totales:<br><span class="expense">$formattedExpense</span></td>
                            <td colspan="1" class="summary-box">Balance Neto:<br><span class="balance">$netBalance</span></td>
                        </tr>
                        <tr><td colspan="5"></td></tr>
                        <tr>
                            <th>Fecha</th>
                            <th>Descripción</th>
                            <th>Tipo</th>
                            <th>Moneda</th>
                            <th>Monto</th>
                        </tr>
            """.trimIndent()

            writer.write(htmlContent)

            transactions.sortedByDescending { it.date }.forEach { tx ->
                val isIncome = tx.type == TransactionType.INCOME
                val typeStr = if (isIncome) "INGRESO" else "EGRESO"
                val typeColor = if (isIncome) "#10b981" else "#ef4444"
                val amountVal = tx.amount

                writer.write("<tr>")
                writer.write("<td>${tx.date}</td>")
                writer.write("<td>${escapeHtml(tx.description)}</td>")
                writer.write("<td style='color: $typeColor; font-weight: bold; text-align: center;'>$typeStr</td>")
                writer.write("<td style='text-align: center;'>${tx.currency}</td>")
                writer.write("<td class='number' style='color: $typeColor; font-weight: bold;'>$amountVal</td>")
                writer.write("</tr>")
            }

            writer.write("""
                    </table>
                </body>
                </html>
            """.trimIndent())

            writer.flush()
            writer.close()

            FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    fun generateDebtsPdf(
        context: Context,
        debts: List<Debt>,
        receivablesSummary: String,
        payablesSummary: String,
        fileName: String
    ): Uri? {
        return try {
            val exportsDir = File(context.cacheDir, "exports")
            if (!exportsDir.exists()) exportsDir.mkdirs()

            val file = File(exportsDir, "$fileName.pdf")
            
            val pdfDocument = PdfDocument()
            val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
            val page = pdfDocument.startPage(pageInfo)
            val canvas = page.canvas

            val paint = Paint()
            var currentY = 50f
            val marginX = 50f

            // Title
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            paint.textSize = 24f
            paint.color = Color.rgb(15, 23, 42) // Slate900
            canvas.drawText("Reporte de Deudas y Préstamos", marginX, currentY, paint)
            currentY += 26f

            // Subtitle
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
            paint.textSize = 12f
            paint.color = Color.rgb(100, 116, 139) // Slate500
            val dateStr = java.time.LocalDate.now().format(java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy", java.util.Locale.forLanguageTag("es-PE")))
            canvas.drawText("Generado el: $dateStr · ControlaT", marginX, currentY, paint)
            currentY += 40f

            // Summary Box
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            paint.textSize = 13f
            paint.color = Color.rgb(16, 185, 129) // Emerald
            canvas.drawText("ME DEBEN: $receivablesSummary", marginX, currentY, paint)
            currentY += 22f

            paint.color = Color.rgb(239, 68, 68) // Red
            canvas.drawText("DEBO PAGAR: $payablesSummary", marginX, currentY, paint)
            currentY += 40f

            // Table Header
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            paint.textSize = 11f
            paint.color = Color.rgb(15, 23, 42)
            canvas.drawText("Persona / Concepto", marginX, currentY, paint)
            canvas.drawText("Tipo", marginX + 200f, currentY, paint)
            canvas.drawText("Pendiente", marginX + 310f, currentY, paint)
            canvas.drawText("Total", marginX + 410f, currentY, paint)
            currentY += 10f

            paint.strokeWidth = 1f
            paint.color = Color.rgb(226, 232, 240)
            canvas.drawLine(marginX, currentY, 545f, currentY, paint)
            currentY += 20f

            // Rows
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
            paint.textSize = 10f

            debts.forEach { d ->
                if (currentY > 780f) return@forEach
                val isPayable = d.type == DebtType.PAYABLE
                val remaining = (d.totalAmount - d.paidAmount).coerceAtLeast(0.0)
                val typeLabel = if (isPayable) "Debo pagar" else "Me deben"
                val curr = d.currency ?: "PEN"
                val pendingFormatted = AppCurrencies.format(remaining, curr)
                val totalFormatted = AppCurrencies.format(d.totalAmount, curr)

                paint.color = Color.rgb(15, 23, 42)
                paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                canvas.drawText(d.person.take(24), marginX, currentY, paint)

                paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
                paint.color = if (isPayable) Color.rgb(239, 68, 68) else Color.rgb(16, 185, 129)
                canvas.drawText(typeLabel, marginX + 200f, currentY, paint)

                paint.color = Color.rgb(15, 23, 42)
                canvas.drawText(pendingFormatted, marginX + 310f, currentY, paint)
                paint.color = Color.rgb(100, 116, 139)
                canvas.drawText(totalFormatted, marginX + 410f, currentY, paint)

                currentY += 22f
            }

            // Footer
            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.ITALIC)
            paint.textSize = 10f
            paint.color = Color.rgb(148, 163, 184)
            canvas.drawText("Generado por ControlaT App", marginX, 800f, paint)

            pdfDocument.finishPage(page)

            val fos = FileOutputStream(file)
            pdfDocument.writeTo(fos)
            pdfDocument.close()
            fos.close()

            FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    private fun escapeHtml(text: String): String {
        return text.replace("&", "&amp;")
                   .replace("<", "&lt;")
                   .replace(">", "&gt;")
                   .replace("\"", "&quot;")
                   .replace("'", "&#39;")
    }
}
