import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Goal } from '../services/goals'
import { getCurrencySymbol, convertAmount } from '../context/CurrencyContext'
import type { CurrencyCode } from '../types'
import { parseDateLocal } from './dateParser'
import { todayLocal } from './dateParser'

export const generateGoalReport = async (
    goals: Goal[],
    baseCurrencySymbol: string = 'S/.',
    userCurrency: CurrencyCode = 'PEN',
    rates: Record<string, number> = {}
) => {
    // Dynamic import to reduce initial bundle size
    const jsPDF = (await import('jspdf')).default;
    const autoTable = (await import('jspdf-autotable')).default;

    const doc = new jsPDF()
    const themeColor: [number, number, number] = [5, 150, 105] // emerald-600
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
    doc.setTextColor(209, 250, 229) // emerald-100
    doc.text('Reporte de Metas de Ahorro', 14, 32)

    doc.text(`Generado: ${format(new Date(), "d MMM yyyy HH:mm", { locale: es })}`, pageWidth - 14, 25, { align: 'right' })

    // --- Calculations (convertAmount para multimoneda correcta) ---
    const totalSavedBase = goals.reduce((acc, g) => {
        const goalCur = (g.currency || 'PEN') as CurrencyCode
        return acc + convertAmount(g.current_amount, goalCur, userCurrency, rates as Record<CurrencyCode, number>)
    }, 0)
    const totalSavedRounded = Math.round(totalSavedBase * 100) / 100

    const totalTargetBase = goals.reduce((acc, g) => {
        const goalCur = (g.currency || 'PEN') as CurrencyCode
        return acc + convertAmount(g.target_amount, goalCur, userCurrency, rates as Record<CurrencyCode, number>)
    }, 0)
    const totalTargetRounded = Math.round(totalTargetBase * 100) / 100

    const totalProgress = totalTargetRounded > 0 ? (totalSavedRounded / totalTargetRounded) * 100 : 0

    // --- KPI Cards ---
    const startY = 50
    const cardWidth = (pageWidth - 28 - 16) / 3
    const cardHeight = 24

    const drawKpi = (x: number, title: string, value: string, sub: string, color: [number, number, number]) => {
        doc.setFillColor(240, 253, 244) // emerald-50
        doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, 'F')

        doc.setDrawColor(...color)
        doc.setLineWidth(1)
        doc.line(x, startY + 2, x, startY + cardHeight - 2)

        doc.setFontSize(8)
        doc.setTextColor(5, 150, 105) // emerald-600
        doc.text(title, x + 5, startY + 8)

        doc.setFontSize(11)
        doc.setTextColor(6, 78, 59) // emerald-950
        doc.setFont('helvetica', 'bold')
        doc.text(value, x + 5, startY + 16)

        doc.setFontSize(7)
        doc.setTextColor(16, 185, 129) // emerald-500
        doc.setFont('helvetica', 'normal')
        doc.text(sub, x + 5, startY + 21)
    }

    drawKpi(14, 'Total Ahorrado', `${baseCurrencySymbol} ${totalSavedRounded.toLocaleString()}`, `${goals.length} metas activas`, [16, 185, 129])
    drawKpi(14 + cardWidth + 8, 'Objetivo Global', `${baseCurrencySymbol} ${totalTargetRounded.toLocaleString()}`, `Meta combinada`, [59, 130, 246])
    drawKpi(14 + (cardWidth + 8) * 2, 'Progreso', `${totalProgress.toFixed(1)}%`, totalProgress >= 100 ? '¡Objetivo alcanzado!' : 'En camino', [249, 115, 22])

    // --- Table ---
    const rows = goals.map(g => {
        const progress = (g.current_amount / g.target_amount) * 100
        const symbol = getCurrencySymbol(g.currency as CurrencyCode || 'PEN')
        return [
            g.name,
            `${symbol} ${g.target_amount.toLocaleString()}`,
            `${symbol} ${g.current_amount.toLocaleString()}`,
            `${progress.toFixed(1)}%`,
            g.deadline ? format(parseDateLocal(g.deadline), 'dd/MM/yyyy') : 'Sin fecha',
            progress >= 100 ? 'COMPLETADA' : 'EN PROGRESO'
        ]
    })

    autoTable(doc, {
        startY: 85,
        head: [['Meta', 'Objetivo', 'Ahorrado', '%', 'Fecha Límite', 'Estado']],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: themeColor, textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 9, cellPadding: 4, valign: 'middle' },
        columnStyles: {
            0: { fontStyle: 'bold' },
            5: { fontStyle: 'bold', halign: 'center' }
        },
        didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 5) {
                const text = data.cell.text[0]
                if (text === 'COMPLETADA') data.cell.styles.textColor = [16, 185, 129] // Emerald
                else data.cell.styles.textColor = [59, 130, 246] // Blue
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
        doc.save(`Metas-Ahorro-${todayLocal()}.pdf`)
    }
}
