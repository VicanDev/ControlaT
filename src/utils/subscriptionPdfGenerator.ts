import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Subscription } from '../types'
import type { CurrencyCode } from '../types'
import { convertAmount } from '../context/CurrencyContext'
import { subscriptionService } from '../services/subscriptions'
import { todayLocal } from './dateParser'

export const generateSubscriptionReport = async (
    subscriptions: Subscription[],
    currencySymbol: string = 'S/.',
    userCurrency: CurrencyCode = 'PEN',
    rates?: Record<CurrencyCode, number>
) => {
    // Dynamic import to reduce initial bundle size
    const jsPDF = (await import('jspdf')).default;
    const autoTable = (await import('jspdf-autotable')).default;

    const doc = new jsPDF()
    const themeColor: [number, number, number] = [88, 28, 135] // Purple-900
    const pageWidth = doc.internal.pageSize.width

    // --- Header ---
    doc.setFillColor(...themeColor)
    doc.rect(0, 0, pageWidth, 40, 'F')

    doc.setFontSize(22)
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.text('ControlaT', 14, 25)

    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(216, 180, 254) // Purple-300
    doc.text('Reporte de Pagos Recurrentes (Suscripciones)', 14, 32)

    doc.text(`Generado: ${format(new Date(), "d 'de' MMMM, yyyy", { locale: es })}`, pageWidth - 14, 25, { align: 'right' })

    // --- Calculations (multimoneda: convertir a moneda del usuario cuando hay rates) ---
    const activeSubs = subscriptions.filter(s => s.active)
    const convert = (amount: number, subCurrency: CurrencyCode) =>
        rates ? convertAmount(amount, subCurrency, userCurrency, rates) : amount

    const monthlyTotalRaw = activeSubs.reduce((acc, s) => {
        const amt = convert(Number(s.amount), (s.currency || 'PEN') as CurrencyCode)
        if (s.frequency === 'yearly') return acc + amt / 12
        return acc + amt
    }, 0)
    const monthlyTotal = Math.round(monthlyTotalRaw * 100) / 100

    const yearlyTotalRaw = activeSubs.reduce((acc, s) => {
        const amt = convert(Number(s.amount), (s.currency || 'PEN') as CurrencyCode)
        if (s.frequency === 'yearly') return acc + amt
        return acc + amt * 12
    }, 0)
    const yearlyTotal = Math.round(yearlyTotalRaw * 100) / 100

    // Count by Type
    const monthlyCount = activeSubs.filter(s => s.frequency !== 'yearly').length
    const yearlyCount = activeSubs.filter(s => s.frequency === 'yearly').length


    // --- KPI Cards ---
    const startY = 55
    const cardWidth = (pageWidth - 28 - 16) / 3
    const cardHeight = 24

    const drawKpi = (x: number, title: string, value: string, sub: string, color: [number, number, number]) => {
        doc.setFillColor(250, 245, 255) // Purple-50
        doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, 'F')

        doc.setDrawColor(...color)
        doc.setLineWidth(1)
        doc.line(x, startY + 2, x, startY + cardHeight - 2)

        doc.setFontSize(8)
        doc.setTextColor(107, 33, 168) // Purple-800
        doc.text(title, x + 5, startY + 8)

        doc.setFontSize(11)
        doc.setTextColor(15, 23, 42)
        doc.setFont('helvetica', 'bold')
        doc.text(value, x + 5, startY + 16)

        doc.setFontSize(7)
        doc.setTextColor(107, 33, 168)
        doc.setFont('helvetica', 'normal')
        doc.text(sub, x + 5, startY + 21)
    }

    drawKpi(14, 'Costo Anual Total', `${currencySymbol} ${yearlyTotal.toFixed(2)}`, 'Proyección a 12 meses', [147, 51, 234])
    drawKpi(14 + cardWidth + 8, 'Costo Mensual', `${currencySymbol} ${monthlyTotal.toFixed(2)}`, 'Promedio mensualizado', [236, 72, 153])
    drawKpi(14 + (cardWidth + 8) * 2, 'Servicios Activos', `${activeSubs.length}`, `${monthlyCount} mes / ${yearlyCount} año`, [168, 85, 247])

    // --- Table (próxima fecha con getNextPaymentDate; montos convertidos si hay rates) ---
    const rows = activeSubs
        .sort((a, b) => (convert(Number(b.amount), (b.currency || 'PEN') as CurrencyCode)) - (convert(Number(a.amount), (a.currency || 'PEN') as CurrencyCode)))
        .map(s => {
            const isYearly = s.frequency === 'yearly'
            const subCur = (s.currency || 'PEN') as CurrencyCode
            const amountConv = convert(Number(s.amount), subCur)
            const nextDate = subscriptionService.getNextPaymentDate(s)

            return [
                s.description,
                s.category?.name || 'General',
                isYearly ? 'ANUAL' : 'Mensual',
                `${currencySymbol} ${amountConv.toFixed(2)}`,
                `${currencySymbol} ${(isYearly ? amountConv / 12 : amountConv).toFixed(2)}`,
                `${currencySymbol} ${(isYearly ? amountConv : amountConv * 12).toFixed(2)}`,
                format(nextDate, 'dd/MM/yyyy')
            ]
        })

    autoTable(doc, {
        startY: 85,
        head: [['Servicio', 'Categoría', 'Frecuencia', 'Costo', 'Impacto Mes', 'Impacto Año', 'Prox. Pago']],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: themeColor, textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8, cellPadding: 3, valign: 'middle' },
        columnStyles: {
            0: { fontStyle: 'bold' },
            2: { fontStyle: 'bold' },
            5: { fontStyle: 'bold', textColor: [220, 38, 38] } // Impacto Año highlighted
        },
        didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 2) {
                if (data.cell.text[0] === 'ANUAL') {
                    data.cell.styles.textColor = [79, 70, 229] // Indigo
                }
            }
        }
    })

    // Footer
    const pageCount = (doc as any).internal.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(8)
        doc.setTextColor(150)
        doc.text(`Página ${i} de ${pageCount}`, 105, 290, { align: 'center' })
    }

    // Output
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
    if (isMobile) {
        window.open(URL.createObjectURL(doc.output('blob')), '_blank')
    } else {
        doc.save(`Suscripciones-${todayLocal()}.pdf`)
    }
}
