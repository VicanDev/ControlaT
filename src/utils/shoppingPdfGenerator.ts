import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { ShoppingList, ShoppingItem } from '../types/shopping'

export const generateShoppingReport = async (list: ShoppingList, items: ShoppingItem[], currencySymbol: string = 'S/') => {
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
    doc.text(`Lista de Compras: ${list.name}`, 14, 32)

    doc.text(`Generado: ${format(new Date(), "d MMM yyyy HH:mm", { locale: es })}`, pageWidth - 14, 25, { align: 'right' })

    // --- Calculations ---
    const totalEstimated = items.reduce((acc, i) => acc + (i.estimated_price * i.quantity), 0)
    const totalReal = items.reduce((acc, i) => acc + (i.real_price * i.quantity), 0)
    const difference = totalEstimated - totalReal
    const savings = difference > 0 ? difference : 0
    const overspend = difference < 0 ? Math.abs(difference) : 0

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

        doc.setFontSize(10)
        doc.setTextColor(6, 78, 59) // emerald-950
        doc.setFont('helvetica', 'bold')
        doc.text(value, x + 5, startY + 16)

        doc.setFontSize(7)
        doc.setTextColor(16, 185, 129) // emerald-500
        doc.setFont('helvetica', 'normal')
        doc.text(sub, x + 5, startY + 21)
    }

    drawKpi(14, 'Presupuesto Inicial', `${currencySymbol} ${totalEstimated.toLocaleString()}`, `${items.length} productos`, [16, 185, 129])
    drawKpi(14 + cardWidth + 8, 'Gasto Real Total', `${currencySymbol} ${totalReal.toLocaleString()}`, `Monto final pagado`, [59, 130, 246])

    if (savings > 0) {
        drawKpi(14 + (cardWidth + 8) * 2, 'Ahorro Logrado', `${currencySymbol} ${savings.toLocaleString()}`, '¡Por debajo del presupuesto!', [16, 185, 129])
    } else if (overspend > 0) {
        drawKpi(14 + (cardWidth + 8) * 2, 'Exceso de Gasto', `${currencySymbol} ${overspend.toLocaleString()}`, 'Sobrepresupuestado', [220, 38, 38])
    } else {
        drawKpi(14 + (cardWidth + 8) * 2, 'Balance', `${currencySymbol} 0.00`, 'Exacto al presupuesto', [107, 114, 128])
    }

    // --- Table ---
    const rows = items.map(item => [
        item.name,
        item.category?.name || 'Varios',
        item.quantity.toString(),
        `${currencySymbol} ${item.estimated_price.toLocaleString()}`,
        `${currencySymbol} ${item.real_price.toLocaleString()}`,
        item.is_checked ? 'COMPRADO' : 'PENDIENTE'
    ])

    autoTable(doc, {
        startY: 85,
        head: [['Producto', 'Categoría', 'Cant.', 'Est.', 'Real', 'Estado']],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: themeColor, textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8, cellPadding: 3, valign: 'middle' },
        columnStyles: {
            0: { fontStyle: 'bold', cellWidth: 50 },
            4: { fontStyle: 'bold' }
        },
        didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 4) {
                const item = items[data.row.index]
                if (item.real_price > item.estimated_price && item.estimated_price > 0) {
                    data.cell.styles.textColor = [220, 38, 38] // Red
                } else if (item.real_price < item.estimated_price && item.real_price > 0) {
                    data.cell.styles.textColor = [16, 185, 129] // Emerald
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
        doc.save(`Lista-Compras-${list.name.replace(/\s+/g, '-')}-${format(new Date(), 'yyyy-MM-dd')}.pdf`)
    }
}
