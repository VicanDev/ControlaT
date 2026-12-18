import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Debt } from '../types/debt'
import type { DebtPayment } from '../services/debts'
import { getUserLocale } from './locale'
import { getCurrencySymbol } from '../context/CurrencyContext'
import type { CurrencyCode } from '../types'
import { parseDateLocal } from './dateParser'

export const generateDebtReport = async (debts: Debt[], userCurrency: CurrencyCode = 'PEN', rates: Record<string, number> = {}) => {
    // Dynamic import to reduce initial bundle size
    const jsPDF = (await import('jspdf')).default;
    const autoTable = (await import('jspdf-autotable')).default;

    const doc = new jsPDF()
    const themeColor: [number, number, number] = [15, 23, 42] // Slate-900 (Darker/Formal)

    // --- Header Background ---
    doc.setFillColor(themeColor[0], themeColor[1], themeColor[2])
    doc.rect(0, 0, 210, 40, 'F')

    // --- Logo / Brand Title ---
    doc.setFontSize(24)
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.text('ControlaT', 14, 25)

    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(148, 163, 184) // Slate-400
    doc.text('Balance General de Deudas y Préstamos', 14, 32)

    // --- Date Right Aligned ---
    doc.setFontSize(10)
    doc.text(`Generado: ${format(new Date(), "d 'de' MMMM, yyyy", { locale: es })}`, 195, 25, { align: 'right' })

    // --- Calculations ---
    const currentRate = rates[userCurrency] || 1
    const getValInUserCurrency = (d: Debt) => {
        const amount = d.total_amount - d.paid_amount
        // We assume rates are relative to base (PEN or USD depending on config, but here we align with Debts.tsx logic)
        // logic from Debts.tsx: (amount * rateToPEN) / currentRate
        const rateToBase = d.exchange_rate || rates[d.currency as string] || 1
        return (amount * rateToBase) / currentRate
    }

    const payables = debts.filter(d => d.type === 'payable' && d.status === 'active')
    const receivables = debts.filter(d => d.type === 'receivable' && d.status === 'active')

    const totalPayable = payables.reduce((acc, curr) => acc + getValInUserCurrency(curr), 0)
    const totalReceivable = receivables.reduce((acc, curr) => acc + getValInUserCurrency(curr), 0)
    const netPosition = totalReceivable - totalPayable

    // --- Summary Cards ---
    const startY = 55
    const cardWidth = 55
    const cardHeight = 28
    const gap = 8
    const targetSymbol = getCurrencySymbol(userCurrency)

    const drawCard = (x: number, title: string, subtitle: string, amount: number, color: [number, number, number]) => {
        // Shadow/Bg
        doc.setFillColor(248, 250, 252)
        doc.roundedRect(x, startY, cardWidth, cardHeight, 3, 3, 'F')

        // Border left
        doc.setDrawColor(color[0], color[1], color[2])
        doc.setLineWidth(1.5)
        doc.line(x, startY + 2, x, startY + cardHeight - 2)

        // Title
        doc.setFontSize(9)
        doc.setTextColor(100, 116, 139)
        doc.text(title, x + 6, startY + 8)

        // Subtitle (Count)
        doc.setFontSize(7)
        doc.setTextColor(148, 163, 184)
        doc.text(subtitle, x + 6, startY + 13)

        // Amount (Normalized Summary in User Currency)
        doc.setFontSize(12)
        doc.setTextColor(15, 23, 42)
        doc.setFont('helvetica', 'bold')
        doc.text(`${targetSymbol} ${Number(amount).toLocaleString(getUserLocale(), { minimumFractionDigits: 2 })}`, x + 6, startY + 22)
        doc.setFont('helvetica', 'normal')
    }

    const margin = 14
    drawCard(
        margin,
        'Por Pagar (Deudas)',
        `${payables.length} activas`,
        totalPayable,
        [239, 68, 68] // Red
    )
    drawCard(
        margin + cardWidth + gap,
        'Por Cobrar (Activos)',
        `${receivables.length} activos`,
        totalReceivable,
        [16, 185, 129] // Emerald
    )
    drawCard(
        margin + (cardWidth + gap) * 2,
        'Posición Neta',
        netPosition >= 0 ? `A favor (${userCurrency})` : `En contra (${userCurrency})`,
        Math.abs(netPosition),
        netPosition >= 0 ? [59, 130, 246] : [249, 115, 22] // Blue or Orange
    )

    // --- Table ---
    const sortedDebts = [...debts].sort((a, b) => {
        const aRemaining = getValInUserCurrency(a)
        const bRemaining = getValInUserCurrency(b)
        return bRemaining - aRemaining
    })

    const tableData = sortedDebts.map(d => {
        const remaining = d.total_amount - d.paid_amount
        const now = new Date()
        const dueDate = d.due_date ? parseDateLocal(d.due_date) : null
        const isOverdue = dueDate && dueDate < now

        let statusStr = d.status === 'paid' ? 'Pagado' : 'Activo'
        if (d.status === 'active' && isOverdue) statusStr = 'VENCIDO'

        // Use helper for row currency symbol
        const symbol = getCurrencySymbol(d.currency as CurrencyCode)

        const createdDate = d.created_at ? format(new Date(d.created_at), 'dd/MM/yy HH:mm') : '-'

        return [
            d.person,
            d.type === 'receivable' ? 'Me deben' : 'Debo',
            `${symbol} ${d.total_amount.toLocaleString(getUserLocale(), { minimumFractionDigits: 2 })}`,
            `${symbol} ${d.paid_amount.toLocaleString(getUserLocale(), { minimumFractionDigits: 2 })}`,
            `${symbol} ${remaining.toLocaleString(getUserLocale(), { minimumFractionDigits: 2 })}`,
            d.due_date ? format(parseDateLocal(d.due_date), 'dd/MM/yyyy') : '-',
            createdDate,
            statusStr
        ]
    })

    autoTable(doc, {
        startY: 95,
        head: [['Persona/Entidad', 'Tipo', 'Total', 'Pagado', 'Pendiente', 'Vencimiento', 'Creado', 'Estado']],
        body: tableData,
        theme: 'grid',
        headStyles: {
            fillColor: themeColor,
            textColor: 255,
            fontStyle: 'bold',
            halign: 'left',
            cellPadding: 6
        },
        styles: {
            fontSize: 9,
            cellPadding: 5,
            textColor: [51, 65, 85],
            valign: 'middle'
        },
        columnStyles: {
            0: { fontStyle: 'bold' },
            1: { cellWidth: 20 },
            4: { fontStyle: 'bold', textColor: [15, 23, 42] }, // Remaining column
            6: { fontSize: 7, textColor: [100, 116, 139] }, // Created timestamp
            7: { halign: 'center', fontSize: 8, fontStyle: 'bold' } // Status
        },
        didParseCell: (data) => {
            if (data.section === 'body') {
                const rawRow = data.row.raw as any
                const type = rawRow[1]
                const status = rawRow[7]  // Status column moved to index 7

                // Colorize 'Tipo' column
                if (data.column.index === 1) {
                    data.cell.styles.textColor = type === 'Me deben' ? [16, 185, 129] : [239, 68, 68]
                }

                // Colorize 'Estado' column (now at index 7)
                if (data.column.index === 7) {
                    if (status === 'VENCIDO') data.cell.styles.textColor = [239, 68, 68]
                    if (status === 'Pagado') data.cell.styles.textColor = [100, 116, 139]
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
        doc.text(
            `Reporte generado por ControlaT - Página ${i} de ${pageCount}`,
            105,
            285,
            { align: 'center' }
        )
    }

    // Safe Output
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)

    if (isMobile) {
        const blob = doc.output('blob')
        const url = URL.createObjectURL(blob)
        window.open(url, '_blank')
    } else {
        doc.save(`ControlaT-Deudas-${format(new Date(), 'yyyy-MM-dd')}.pdf`)
    }
}

export const generateSingleDebtPdf = async (debt: Debt, payments: DebtPayment[] = []) => {
    const jsPDF = (await import('jspdf')).default
    const autoTable = (await import('jspdf-autotable')).default

    const doc = new jsPDF()
    const themeColor: [number, number, number] = [15, 23, 42] // Slate-900

    // Moneda dinámica del registro específico
    const currency = (debt.currency || 'PEN') as CurrencyCode
    const symbol = getCurrencySymbol(currency)
    const locale = getUserLocale()

    const isPayable = debt.type === 'payable'
    const docTitle = isPayable ? 'Comprobante de Compromiso de Pago' : 'Comprobante de Préstamo Otorgado'
    const docSubtitle = isPayable
        ? `Acreedor: ${debt.person}`
        : `Deudor: ${debt.person}`

    // --- Header Background ---
    doc.setFillColor(themeColor[0], themeColor[1], themeColor[2])
    doc.rect(0, 0, 210, 42, 'F')

    // --- Logo / Brand Title ---
    doc.setFontSize(22)
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.text('ControlaT', 14, 22)

    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(148, 163, 184)
    doc.text(docTitle, 14, 30)
    doc.text(`Moneda: ${currency} (${symbol})`, 14, 37)

    // --- Date Right Aligned ---
    doc.setFontSize(9)
    doc.setTextColor(203, 213, 225)
    doc.text(`Fecha de emisión: ${format(new Date(), "d 'de' MMMM, yyyy", { locale: es })}`, 195, 22, { align: 'right' })
    doc.text(`Estado: ${debt.status === 'paid' ? 'SALDADO / COMPLETADO' : 'ACTIVO / EN PROCESO'}`, 195, 30, { align: 'right' })

    // --- Information Box ---
    const infoY = 48
    doc.setFillColor(248, 250, 252) // slate-50
    doc.roundedRect(14, infoY, 182, 28, 3, 3, 'F')
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.5)
    doc.roundedRect(14, infoY, 182, 28, 3, 3, 'S')

    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(15, 23, 42)
    doc.text(docSubtitle, 20, infoY + 8)

    doc.setFontSize(8.5)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(71, 85, 105)

    const descText = debt.description || debt.notes || 'Préstamo personal sin descripción'
    doc.text(`Concepto: ${descText.length > 60 ? descText.substring(0, 57) + '...' : descText}`, 20, infoY + 15)

    const startDateStr = debt.start_date || (debt.created_at ? format(new Date(debt.created_at), 'dd/MM/yyyy') : '-')
    const dueDateStr = debt.due_date ? format(parseDateLocal(debt.due_date), 'dd/MM/yyyy') : 'No especificada'
    doc.text(`Fecha de Inicio: ${startDateStr}   |   Fecha de Vencimiento: ${dueDateStr}`, 20, infoY + 22)

    // --- Calculations ---
    const totalAmount = Number(debt.total_amount) || 0
    const paidAmount = Number(debt.paid_amount) || 0
    const remainingAmount = Math.max(0, totalAmount - paidAmount)
    const progressPct = totalAmount > 0 ? Math.round((paidAmount / totalAmount) * 100) : 100

    // --- Summary Cards ---
    const cardsY = 82
    const cardW = 57
    const cardH = 26
    const gap = 5.5

    const drawCard = (x: number, title: string, amount: number, color: [number, number, number], note?: string) => {
        doc.setFillColor(248, 250, 252)
        doc.roundedRect(x, cardsY, cardW, cardH, 3, 3, 'F')

        doc.setDrawColor(color[0], color[1], color[2])
        doc.setLineWidth(1.5)
        doc.line(x, cardsY + 2, x, cardsY + cardH - 2)

        doc.setFontSize(8)
        doc.setTextColor(100, 116, 139)
        doc.setFont('helvetica', 'normal')
        doc.text(title, x + 6, cardsY + 7)

        doc.setFontSize(11)
        doc.setTextColor(color[0], color[1], color[2])
        doc.setFont('helvetica', 'bold')
        doc.text(`${symbol} ${amount.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, x + 6, cardsY + 16)

        if (note) {
            doc.setFontSize(7)
            doc.setTextColor(148, 163, 184)
            doc.setFont('helvetica', 'normal')
            doc.text(note, x + 6, cardsY + 22)
        }
    }

    drawCard(14, 'Monto Original', totalAmount, [30, 41, 59])
    drawCard(14 + cardW + gap, 'Total Abonado', paidAmount, [16, 185, 129], `${progressPct}% amortizado`)
    drawCard(14 + (cardW + gap) * 2, 'Saldo Pendiente', remainingAmount, remainingAmount > 0 ? [239, 68, 68] : [16, 185, 129], remainingAmount === 0 ? '¡Totalmente saldado!' : undefined)

    // --- Table of Payments ---
    const sortedPayments = [...payments].sort((a, b) => {
        const dateA = new Date(a.payment_date).getTime()
        const dateB = new Date(b.payment_date).getTime()
        return dateA - dateB
    })

    let runningPaid = 0
    const tableRows = sortedPayments.map((p, idx) => {
        runningPaid += Number(p.amount)
        const balanceAfter = Math.max(0, totalAmount - runningPaid)
        const formattedDate = p.payment_date ? format(parseDateLocal(p.payment_date.substring(0, 10)), 'dd/MM/yyyy') : '-'
        return [
            `#${idx + 1}`,
            formattedDate,
            `${symbol} ${Number(p.amount).toLocaleString(locale, { minimumFractionDigits: 2 })}`,
            `${symbol} ${balanceAfter.toLocaleString(locale, { minimumFractionDigits: 2 })}`,
            p.notes || p.payment_method || 'Abono registrado'
        ]
    })

    if (tableRows.length === 0) {
        tableRows.push([
            '-',
            '-',
            `${symbol} 0.00`,
            `${symbol} ${totalAmount.toLocaleString(locale, { minimumFractionDigits: 2 })}`,
            'Aún no se han registrado abonos parciales'
        ])
    }

    autoTable(doc, {
        startY: 114,
        head: [['N°', 'Fecha de Abono', 'Monto Abonado', 'Saldo Restante', 'Detalle / Notas']],
        body: tableRows,
        theme: 'grid',
        headStyles: {
            fillColor: themeColor,
            textColor: 255,
            fontStyle: 'bold',
            fontSize: 8.5,
            halign: 'left',
            cellPadding: 5
        },
        styles: {
            fontSize: 8.5,
            cellPadding: 4.5,
            textColor: [51, 65, 85],
            valign: 'middle'
        },
        columnStyles: {
            0: { cellWidth: 12, halign: 'center' },
            1: { cellWidth: 30 },
            2: { cellWidth: 32, fontStyle: 'bold', textColor: [16, 185, 129] },
            3: { cellWidth: 32, fontStyle: 'bold', textColor: [15, 23, 42] },
            4: { cellWidth: 'auto', fontStyle: 'italic', textColor: [100, 116, 139] }
        }
    })

    // --- Footer & Certification ---
    const pageCount = (doc as any).internal.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(8)
        doc.setTextColor(148, 163, 184)
        doc.text(
            `Documento informativo emitido por ControlaT (controla-t.vercel.app) · Página ${i} de ${pageCount}`,
            105,
            285,
            { align: 'center' }
        )
    }

    // Safe Output
    const cleanPerson = debt.person.replace(/[^a-zA-Z0-9]/g, '_')
    const fileName = `Estado_Cuenta_${cleanPerson}_${format(new Date(), 'yyyyMMdd')}.pdf`

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
    if (isMobile) {
        const blob = doc.output('blob')
        const url = URL.createObjectURL(blob)
        window.open(url, '_blank')
    } else {
        doc.save(fileName)
    }
}


