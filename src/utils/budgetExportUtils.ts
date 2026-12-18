import type { Budget } from '@/types'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { getCurrencySymbol } from '@/context/CurrencyContext'

export async function exportBudgetsToExcel(budgets: Budget[], month: Date, userName: string = 'Usuario') {
    // Dynamic import to reduce initial bundle size
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook()
    workbook.creator = 'ControlaT'
    workbook.created = new Date()

    const sheet = workbook.addWorksheet('Presupuesto Mensual', {
        views: [{ showGridLines: false }]
    })

    // Header Section
    sheet.mergeCells('A1:F1')
    const titleCell = sheet.getCell('A1')
    titleCell.value = `CONTROL DE PRESUPUESTO - ${format(month, 'MMMM yyyy', { locale: es }).toUpperCase()}`
    titleCell.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } } // blue-800
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' }
    sheet.getRow(1).height = 30

    // User & Date info
    sheet.mergeCells('A2:F2')
    const infoCell = sheet.getCell('A2')
    infoCell.value = `Usuario: ${userName} | Generado: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`
    infoCell.font = { italic: true, size: 10 }
    infoCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBF3FF' } }
    infoCell.alignment = { horizontal: 'center' }

    // Table Headers
    const headers = ['Categoría', 'Límite', 'Gastado', 'Disponible', '% Uso', 'Estado']
    const headerRow = sheet.addRow(headers)
    headerRow.height = 25
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    headerRow.alignment = { horizontal: 'center', vertical: 'middle' }

    headerRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } } // slate-700
        cell.border = {
            top: { style: 'thin' },
            bottom: { style: 'thin' },
            left: { style: 'thin' },
            right: { style: 'thin' }
        }
    })

    // Data Rows
    budgets.forEach((b, idx) => {
        const spent = b.spent || 0
        const available = b.amount - spent
        const percentage = b.amount > 0 ? (spent / b.amount) * 100 : 0
        const symbol = getCurrencySymbol(b.currency as any || 'PEN')

        const statusLabel = percentage >= 100 ? 'EXCEDIDO' : percentage >= 85 ? 'RIESGO' : 'PENDIENTE'

        const rowData = [
            `${b.category?.icon || ''} ${b.category?.name || 'Varios'}`,
            `${symbol} ${b.amount.toLocaleString()}`,
            `${symbol} ${spent.toLocaleString()}`,
            `${symbol} ${available.toLocaleString()}`,
            `${percentage.toFixed(1)}%`,
            statusLabel
        ]

        const row = sheet.addRow(rowData)
        row.height = 22

        row.eachCell((cell, colNum) => {
            cell.border = {
                bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
            }
            cell.alignment = { vertical: 'middle', horizontal: colNum === 1 ? 'left' : 'right' }

            // Color Coding Status
            if (colNum === 6) {
                cell.alignment = { horizontal: 'center' }
                cell.font = { bold: true }
                if (statusLabel === 'EXCEDIDO') cell.font.color = { argb: 'FFEF4444' }
                else if (statusLabel === 'RIESGO') cell.font.color = { argb: 'FFF59E0B' }
                else cell.font.color = { argb: 'FF10B981' }
            }

            // Zebra styling
            if (idx % 2 !== 0) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
            }
        })
    })

    // Column Widths
    sheet.getColumn(1).width = 25
    sheet.getColumn(2).width = 15
    sheet.getColumn(3).width = 15
    sheet.getColumn(4).width = 15
    sheet.getColumn(5).width = 10
    sheet.getColumn(6).width = 15

    // Download
    const buffer = await workbook.xlsx.writeBuffer()
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ControlaT_Presupuesto_${format(month, 'yyyy_MM')}.xlsx`
    link.click()
    URL.revokeObjectURL(url)
}
