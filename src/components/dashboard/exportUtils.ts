import type { Transaction } from '@/types'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

export async function exportToExcel(
    transactions: Transaction[],
    currencyCode: string = 'PEN',
    amountsPreNormalized: boolean = false
) {
    const getAmount = (t: Transaction) =>
        amountsPreNormalized ? Number(t.amount) : Number(t.amount) * (Number(t.exchange_rate) || 1)

    const incomePEN = transactions
        .filter(t => t.type === 'income')
        .reduce((acc, curr) => acc + getAmount(curr), 0)

    const expensePEN = transactions
        .filter(t => t.type === 'expense')
        .reduce((acc, curr) => acc + getAmount(curr), 0)

    const balancePEN = incomePEN - expensePEN

    // Dynamic import to reduce initial bundle size
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook()
    workbook.creator = 'ControlaT'
    workbook.created = new Date()

    // === SHEET 1: Resumen Ejecutivo ===
    const summarySheet = workbook.addWorksheet('Resumen Ejecutivo', {
        views: [{ showGridLines: false }]
    })

    // Title
    summarySheet.mergeCells('A1:B1')
    const titleCell = summarySheet.getCell('A1')
    titleCell.value = 'REPORTE FINANCIERO - CONTROLAT'
    titleCell.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } }
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } }
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' }
    summarySheet.getRow(1).height = 30

    // Subtitle
    summarySheet.mergeCells('A2:B2')
    const subtitleCell = summarySheet.getCell('A2')
    subtitleCell.value = `Generado: ${format(new Date(), "dd/MM/yyyy 'a las' HH:mm", { locale: es })}`
    subtitleCell.font = { italic: true, size: 10 }
    subtitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } }
    subtitleCell.alignment = { horizontal: 'center' }

    // Section Header
    summarySheet.mergeCells('A4:B4')
    const sectionHeader = summarySheet.getCell('A4')
    sectionHeader.value = `RESUMEN GENERAL (En ${currencyCode})`
    sectionHeader.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } }
    sectionHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF70AD47' } }
    sectionHeader.alignment = { horizontal: 'center' }
    summarySheet.getRow(4).height = 25

    // Table headers
    summarySheet.getCell('A5').value = 'Concepto'
    summarySheet.getCell('B5').value = 'Monto'
    summarySheet.getRow(5).eachCell(cell => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5B9BD5' } }
        cell.alignment = { horizontal: 'center' }
        cell.border = {
            top: { style: 'thin' },
            bottom: { style: 'thin' },
            left: { style: 'thin' },
            right: { style: 'thin' }
        }
    })

    // Data rows
    const summaryData = [
        { concept: 'Total Ingresos', amount: incomePEN.toFixed(2) },
        { concept: 'Total Gastos', amount: expensePEN.toFixed(2) },
        { concept: 'Balance Neto', amount: balancePEN.toFixed(2) }
    ]

    summaryData.forEach((row, idx) => {
        const rowNum = 6 + idx
        summarySheet.getCell(`A${rowNum}`).value = row.concept
        summarySheet.getCell(`B${rowNum}`).value = row.amount
        summarySheet.getRow(rowNum).eachCell((cell, colNumber) => {
            cell.border = {
                top: { style: 'thin', color: { argb: 'FFCCCCCC' } },
                bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
                left: { style: 'thin', color: { argb: 'FFCCCCCC' } },
                right: { style: 'thin', color: { argb: 'FFCCCCCC' } }
            }
            cell.alignment = { horizontal: colNumber === 2 ? 'right' : 'left' }

            // Highlight balance row
            if (idx === 2) {
                cell.font = { bold: true }
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: balancePEN >= 0 ? 'FFC6EFCE' : 'FFFFC7CE' }
                }
            }
        })
    })

    // Statistics section
    summarySheet.mergeCells('A10:B10')
    const statsHeader = summarySheet.getCell('A10')
    statsHeader.value = 'ESTADÍSTICAS'
    statsHeader.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } }
    statsHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC000' } }
    statsHeader.alignment = { horizontal: 'center' }
    summarySheet.getRow(10).height = 25

    summarySheet.getCell('A11').value = 'Total Transacciones'
    summarySheet.getCell('B11').value = transactions.length
    summarySheet.getCell('A12').value = 'Promedio por Transacción'
    summarySheet.getCell('B12').value = transactions.length ? ((incomePEN + expensePEN) / transactions.length).toFixed(2) : "0.00"

    summarySheet.getRow(11).eachCell((cell, colNumber) => {
        cell.border = {
            top: { style: 'thin', color: { argb: 'FFCCCCCC' } },
            bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
            left: { style: 'thin', color: { argb: 'FFCCCCCC' } },
            right: { style: 'thin', color: { argb: 'FFCCCCCC' } }
        }
        cell.alignment = { horizontal: colNumber === 2 ? 'right' : 'left' }
    })

    summarySheet.getRow(12).eachCell((cell, colNumber) => {
        cell.border = {
            top: { style: 'thin', color: { argb: 'FFCCCCCC' } },
            bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
            left: { style: 'thin', color: { argb: 'FFCCCCCC' } },
            right: { style: 'thin', color: { argb: 'FFCCCCCC' } }
        }
        cell.alignment = { horizontal: colNumber === 2 ? 'right' : 'left' }
    })

    // Column widths
    summarySheet.getColumn(1).width = 35
    summarySheet.getColumn(2).width = 20

    // === SHEET 2: Transacciones ===
    const transSheet = workbook.addWorksheet('Transacciones')

    // Headers
    const headers = ['Fecha', 'Descripción', 'Categoría', 'Tipo', 'Moneda', 'Monto', 'T. Cambio', `Monto en ${currencyCode}`]
    const headerRow = transSheet.addRow(headers)
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } }
    headerRow.alignment = { horizontal: 'center', vertical: 'middle' }
    headerRow.height = 20
    headerRow.eachCell(cell => {
        cell.border = {
            top: { style: 'medium' },
            bottom: { style: 'medium' },
            left: { style: 'thin' },
            right: { style: 'thin' }
        }
    })

    // Data rows
    transactions.forEach((t, idx) => {
        const dateStr = String(t.date).split('T')[0]
        const [y, m, d] = dateStr.split('-').map(Number)
        const localDate = new Date(y, m - 1, d)

        const row = transSheet.addRow([
            format(localDate, 'dd/MM/yyyy'),
            t.description,
            t.category?.name || 'Sin categoría',
            t.type === 'income' ? 'Ingreso' : 'Gasto',
            t.currency || 'PEN',
            Number(t.amount),
            t.exchange_rate || 1,
            getAmount(t)
        ])

        const isIncome = t.type === 'income'

        row.eachCell((cell, colNum) => {
            // Borders
            cell.border = {
                top: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                right: { style: 'thin', color: { argb: 'FFE0E0E0' } }
            }

            // Alternating row colors
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: idx % 2 === 0 ? 'FFFFFFFF' : 'FFF2F2F2' }
            }

            // Alignment (numbers right-aligned)
            cell.alignment = {
                horizontal: colNum >= 6 ? 'right' : 'left',
                vertical: 'middle'
            }

            // Type column color coding
            if (colNum === 4) {
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: isIncome ? 'FFC6EFCE' : 'FFFFEBE9' }
                }
                cell.font = {
                    bold: true,
                    color: { argb: isIncome ? 'FF006100' : 'FF9C0006' }
                }
            }

            // Number formatting
            if (colNum === 6 || colNum === 8) {
                cell.numFmt = '#,##0.00'
            }
        })
    })

    // Column widths
    transSheet.getColumn(1).width = 12  // Fecha
    transSheet.getColumn(2).width = 35  // Descripción
    transSheet.getColumn(3).width = 20  // Categoría
    transSheet.getColumn(4).width = 10  // Tipo
    transSheet.getColumn(5).width = 8   // Moneda
    transSheet.getColumn(6).width = 12  // Monto
    transSheet.getColumn(7).width = 10  // T. Cambio
    transSheet.getColumn(8).width = 14  // Monto en base

    // Download
    const buffer = await workbook.xlsx.writeBuffer()
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('target', '_blank') // Force new tab behavior to prevent history issues
    link.download = `ControlaT_Reporte_${format(new Date(), 'yyyy-MM-dd_HHmm')}.xlsx`
    link.click()
    URL.revokeObjectURL(url)
}
