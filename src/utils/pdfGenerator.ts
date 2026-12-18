
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Transaction } from '../types'
import { getCurrencySymbol, type CurrencyCode } from '../context/CurrencyContext'
import { getUserLocale } from './locale'

export const generatePDFReport = async (
    transactions: Transaction[],
    currencySymbol: string = 'S/',
    userName: string = 'Usuario',
    amountsPreNormalized: boolean = false
) => {
    const jsPDF = (await import('jspdf')).default
    const autoTable = (await import('jspdf-autotable')).default

    const doc = new jsPDF()
    const themeColor: [number, number, number] = [67, 56, 202]

    doc.setFillColor(themeColor[0], themeColor[1], themeColor[2])
    doc.rect(0, 0, 210, 40, 'F')

    doc.setFontSize(26)
    doc.setTextColor(255, 255, 255)
    doc.text('ControlaT', 14, 25)

    doc.setFontSize(10)
    doc.setTextColor(224, 231, 255)
    doc.text(`Reporte Financiero de ${userName}`, 14, 32)

    doc.setFontSize(10)
    doc.text(`Generado el: ${format(new Date(), "d 'de' MMMM, yyyy", { locale: es })}`, 195, 25, { align: 'right' })

    const getAmount = (t: Transaction) =>
        amountsPreNormalized ? Number(t.amount) : Number(t.amount) * (Number(t.exchange_rate) || 1)

    const incomePEN = transactions
        .filter(t => t.type === 'income')
        .reduce((acc, curr) => acc + getAmount(curr), 0)

    const expensePEN = transactions
        .filter(t => t.type === 'expense')
        .reduce((acc, curr) => acc + getAmount(curr), 0)

    const balancePEN = incomePEN - expensePEN

    // --- Summary Cards ---
    const startY = 55
    const cardWidth = 55
    const cardHeight = 24
    const gap = 8

    // Helper to draw card
    const drawCard = (x: number, title: string, amount: number, color: [number, number, number]) => {
        // Shadow/Bg
        doc.setFillColor(248, 250, 252)
        doc.roundedRect(x, startY, cardWidth, cardHeight, 3, 3, 'F')

        // Border left
        doc.setDrawColor(color[0], color[1], color[2])
        doc.setLineWidth(1)
        doc.line(x, startY + 2, x, startY + cardHeight - 2)

        // Title
        doc.setFontSize(9)
        doc.setTextColor(100, 116, 139)
        doc.text(title, x + 6, startY + 8)

        // Amount (Normalized Summary is always in PEN/Base for consistency in this report)
        doc.setFontSize(12)
        doc.setTextColor(15, 23, 42)
        doc.setFont('helvetica', 'bold')
        doc.text(`${currencySymbol} ${amount.toLocaleString(getUserLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, x + 6, startY + 18)
        doc.setFont('helvetica', 'normal')
    }

    const margin = 14
    drawCard(margin, 'Total Ingresos', incomePEN, [34, 197, 94])
    drawCard(margin + cardWidth + gap, 'Total Gastos', expensePEN, [239, 68, 68])
    drawCard(margin + (cardWidth + gap) * 2, 'Balance Neto', balancePEN, [59, 130, 246])


    const tableData = transactions.map(t => {
        const symbol = getCurrencySymbol((t.currency as CurrencyCode) || 'PEN')
        const sign = t.type === 'income' ? '+ ' : '- '

        const dateStr = String(t.date).split('T')[0]
        const [y, m, d] = dateStr.split('-').map(Number)
        const localDate = new Date(y, m - 1, d)

        // Extract time from created_at if available
        const timeStr = t.created_at ? new Date(t.created_at).toLocaleTimeString(getUserLocale(), { hour: '2-digit', minute: '2-digit' }) : '-'

        return [
            format(localDate, 'dd MMM yyyy', { locale: es }),
            timeStr,
            t.description,
            t.category?.name || 'General',
            t.type === 'income' ? 'Ingreso' : 'Gasto',
            `${sign}${symbol} ${Number(t.amount).toLocaleString(getUserLocale(), { minimumFractionDigits: 2 })}`,
            // Optional: Show exchange rate if not PEN
            t.currency !== 'PEN' ? `(x${t.exchange_rate})` : '-'
        ]
    })

    autoTable(doc, {
        startY: 90,
        head: [['Fecha', 'Hora', 'Descripción', 'Categoría', 'Tipo', 'Monto', 'T.C.']],
        body: tableData,
        theme: 'striped',
        headStyles: {
            fillColor: themeColor,
            textColor: 255,
            fontStyle: 'bold',
            halign: 'left'
        },
        styles: {
            fontSize: 9,
            cellPadding: 4,
            textColor: [51, 65, 85]
        },
        alternateRowStyles: {
            fillColor: [241, 245, 249] // Slate-100
        },
        columnStyles: {
            0: { cellWidth: 23 },  // Fecha
            1: { cellWidth: 15, halign: 'center', fontSize: 8 },  // Hora
            2: { cellWidth: 'auto' },  // Descripción
            5: { halign: 'right', fontStyle: 'bold' },  // Monto
            6: { halign: 'center', textColor: [148, 163, 184], fontSize: 8 }  // T.C.
        },
        didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 5) {  // Monto column moved to index 5
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const rawRow = data.row.raw as any
                const isIncome = rawRow[4] === 'Ingreso'  // Tipo column moved to index 4
                data.cell.styles.textColor = isIncome ? [22, 163, 74] : [220, 38, 38]
            }
        }
    })

    // Footer
    const pageCount = (doc as any).internal.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(8)
        doc.setTextColor(150)
        doc.text(
            `Página ${i} de ${pageCount} - ControlaT`,
            105,
            290,
            { align: 'center' }
        )
    }

    // Safe Mobile Export (New Tab) vs Desktop Download
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)

    if (isMobile) {
        const blob = doc.output('blob')
        const url = URL.createObjectURL(blob)
        window.open(url, '_blank')
    } else {
        doc.save(`ControlaT-Reporte-${format(new Date(), 'yyyy-MM-dd')}.pdf`)
    }
}
