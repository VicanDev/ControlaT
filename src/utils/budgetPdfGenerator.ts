import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Budget } from '../types'

export const generateBudgetReport = async (budgets: Budget[], date: Date, currencySymbol: string = 'S/') => {
    // Dynamic import to reduce initial bundle size
    const jsPDF = (await import('jspdf')).default;
    const autoTable = (await import('jspdf-autotable')).default;

    const doc = new jsPDF()
    const themeColor: [number, number, number] = [15, 23, 42] // Slate-900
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
    doc.setTextColor(148, 163, 184)
    doc.text(`Reporte de Presupuestos - ${format(date, 'MMMM yyyy', { locale: es }).toUpperCase()}`, 14, 32)

    doc.text(`Generado: ${format(new Date(), "d MMM yyyy HH:mm", { locale: es })}`, pageWidth - 14, 25, { align: 'right' })

    // --- Calculations ---
    const totalBudget = budgets.reduce((acc, b) => acc + b.amount, 0)
    const totalSpent = budgets.reduce((acc, b) => acc + (b.spent || 0), 0)
    const totalRemaining = totalBudget - totalSpent
    const totalProgress = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0

    // Count status
    const critical = budgets.filter(b => (b.spent || 0) > b.amount).length
    // --- KPI Cards ---
    const startY = 50
    const cardWidth = (pageWidth - 28 - 16) / 3
    const cardHeight = 24

    const drawKpi = (x: number, title: string, value: string, sub: string, color: [number, number, number]) => {
        doc.setFillColor(248, 250, 252)
        doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, 'F')

        doc.setDrawColor(...color)
        doc.setLineWidth(1)
        doc.line(x, startY + 2, x, startY + cardHeight - 2)

        doc.setFontSize(8)
        doc.setTextColor(100, 116, 139)
        doc.text(title, x + 5, startY + 8)

        doc.setFontSize(11)
        doc.setTextColor(15, 23, 42)
        doc.setFont('helvetica', 'bold')
        doc.text(value, x + 5, startY + 16)

        doc.setFontSize(7)
        doc.setTextColor(100, 116, 139)
        doc.setFont('helvetica', 'normal')
        doc.text(sub, x + 5, startY + 21)
    }

    drawKpi(14, 'Presupuesto Total', `${currencySymbol} ${totalBudget.toFixed(2)}`, `${budgets.length} categorías`, [59, 130, 246])
    drawKpi(14 + cardWidth + 8, 'Ejecutado (Gastado)', `${currencySymbol} ${totalSpent.toFixed(2)}`, `${totalProgress.toFixed(1)}% del total`, [249, 115, 22])
    drawKpi(14 + (cardWidth + 8) * 2, 'Disponible', `${currencySymbol} ${totalRemaining.toFixed(2)}`, critical > 0 ? `⚠️ ${critical} excedidos` : '✅ Todo en orden', [16, 185, 129])

    // --- Table ---
    // Sort: Critical first, then by spent amount desc
    const sorted = [...budgets].sort((a, b) => {
        const pA = a.amount > 0 ? ((a.spent || 0) / a.amount) : 0
        const pB = b.amount > 0 ? ((b.spent || 0) / b.amount) : 0
        if (pA > 1 && pB <= 1) return -1
        if (pB > 1 && pA <= 1) return 1
        return (b.spent || 0) - (a.spent || 0)
    })

    const rows = sorted.map(b => {
        const spent = b.spent || 0
        const progress = b.amount > 0 ? (spent / b.amount) * 100 : 0
        let status = 'Normal'
        if (progress > 100) status = 'EXCEDIDO'
        else if (progress > 85) status = 'Riesgo'

        return [
            b.category?.name || 'Sin categoría',
            `${currencySymbol} ${b.amount.toFixed(2)}`,
            `${currencySymbol} ${spent.toFixed(2)}`,
            `${progress.toFixed(1)}%`,
            `${currencySymbol} ${(b.amount - spent).toFixed(2)}`,
            status
        ]
    })

    autoTable(doc, {
        startY: 85,
        head: [['Categoría', 'Presupuesto', 'Gastado', '% Uso', 'Disponible', 'Estado']],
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
                if (text === 'EXCEDIDO') data.cell.styles.textColor = [220, 38, 38] // Red
                else if (text === 'Riesgo') data.cell.styles.textColor = [217, 119, 6] // Amber
                else data.cell.styles.textColor = [22, 163, 74] // Green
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
        doc.save(`Presupuesto-${format(date, 'MMM-yyyy')}.pdf`)
    }
}
