/**
 * CONTROLAT - Exportar para contador
 * Excel con transacciones y todos los campos fiscales, estructura clara para declaraciones.
 */

import type { Transaction } from '@/types'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

const DOC_TYPE_LABEL: Record<string, string> = {
    boleta: 'Boleta',
    factura: 'Factura',
    recibo: 'Recibo',
    none: 'Sin comprobante',
}

export async function exportForAccountant(
    transactions: Transaction[],
    currencyCode: string,
    amountsPreNormalized = false
): Promise<void> {
    const getAmount = (t: Transaction) =>
        amountsPreNormalized ? Number(t.amount) : Number(t.amount) * (Number(t.exchange_rate) || 1)

    const income = transactions.filter(t => t.type === 'income').reduce((acc, t) => acc + getAmount(t), 0)
    const expense = transactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + getAmount(t), 0)
    const balance = income - expense

    const ExcelJS = (await import('exceljs')).default
    const workbook = new ExcelJS.Workbook()
    workbook.creator = 'ControlaT'
    workbook.created = new Date()

    // ========== HOJA 1: Resumen ==========
    const summarySheet = workbook.addWorksheet('Resumen', { views: [{ showGridLines: false }] })
    summarySheet.mergeCells('A1:B1')
    summarySheet.getCell('A1').value = 'REPORTE PARA CONTADOR - CONTROLAT'
    summarySheet.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }
    summarySheet.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E5090' } }
    summarySheet.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' }
    summarySheet.getRow(1).height = 28

    summarySheet.mergeCells('A2:B2')
    summarySheet.getCell('A2').value = `Generado: ${format(new Date(), "dd/MM/yyyy 'a las' HH:mm", { locale: es })}`
    summarySheet.getCell('A2').font = { italic: true, size: 10 }
    summarySheet.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } }
    summarySheet.getCell('A2').alignment = { horizontal: 'center' }

    summarySheet.getCell('A4').value = 'RESUMEN GENERAL'
    summarySheet.getCell('A4').font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } }
    summarySheet.getCell('A4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF70AD47' } }
    summarySheet.getRow(4).height = 22

    const summaryHeaders = ['Concepto', `Monto (${currencyCode})`]
    summaryHeaders.forEach((h, i) => {
        const cell = summarySheet.getCell(5, i + 1)
        cell.value = h
        cell.font = { bold: true }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5B9BD5' } }
        cell.alignment = { horizontal: i === 1 ? 'right' : 'left' }
    })

    const summaryRows = [
        ['Total Ingresos', income.toFixed(2)],
        ['Total Gastos', expense.toFixed(2)],
        ['Balance', balance.toFixed(2)],
        ['', ''],
        ['Total movimientos', String(transactions.length)],
    ]
    summaryRows.forEach((row, idx) => {
        const r = 6 + idx
        summarySheet.getCell(`A${r}`).value = row[0]
        summarySheet.getCell(`B${r}`).value = row[1]
        summarySheet.getCell(`B${r}`).alignment = { horizontal: 'right' }
        if (idx === 2) {
            summarySheet.getRow(r).eachCell(c => {
                c.font = { bold: true }
                c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: balance >= 0 ? 'FFC6EFCE' : 'FFFFC7CE' } }
            })
        }
    })
    const noteRow = 6 + summaryRows.length
    summarySheet.getCell(`A${noteRow}`).value = 'Nota: para respaldo completo use Ajustes → Copia de seguridad / Exportar tus datos.'
    summarySheet.getCell(`A${noteRow}`).font = { italic: true, size: 9 }
    summarySheet.mergeCells(`A${noteRow}:B${noteRow}`)

    summarySheet.getColumn(1).width = 28
    summarySheet.getColumn(2).width = 18

    // ========== HOJA 2: Transacciones (con campos fiscales) ==========
    const txSheet = workbook.addWorksheet('Transacciones')
    const headers = [
        'Fecha',
        'Descripción',
        'Categoría',
        'Tipo',
        'Moneda',
        'Monto',
        'T.Cambio',
        `Monto ${currencyCode}`,
        'Tipo comprobante',
        'Nº comprobante',
        'RUC',
        'Razón social',
        'Fecha emisión',
        'Declarado',
    ]
    const headerRow = txSheet.addRow(headers)
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E5090' } }
    headerRow.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    headerRow.height = 22
    headerRow.eachCell(c => {
        c.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } }
    })

    transactions.forEach((t, idx) => {
        const dateStr = String(t.date).split('T')[0]
        const [y, m, d] = dateStr.split('-').map(Number)
        const localDate = new Date(y, m - 1, d)
        const fiscalDate = t.fiscal_emission_date
            ? (() => {
                const s = String(t.fiscal_emission_date).split('T')[0]
                const [yy, mm, dd] = s.split('-').map(Number)
                return format(new Date(yy, mm - 1, dd), 'dd/MM/yyyy')
            })()
            : ''

        const row = txSheet.addRow([
            format(localDate, 'dd/MM/yyyy'),
            t.description ?? '',
            t.category?.name ?? 'Sin categoría',
            t.type === 'income' ? 'Ingreso' : 'Gasto',
            t.currency ?? 'PEN',
            Number(t.amount),
            t.exchange_rate ?? 1,
            getAmount(t),
            t.document_type ? DOC_TYPE_LABEL[t.document_type] ?? t.document_type : '',
            t.document_number ?? '',
            t.ruc ?? '',
            t.fiscal_social_reason ?? '',
            fiscalDate,
            t.is_declared ? 'Sí' : 'No',
        ])

        row.eachCell((cell, colNum) => {
            cell.border = {
                top: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                right: { style: 'thin', color: { argb: 'FFE0E0E0' } },
            }
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8F8F8' },
            }
            cell.alignment = {
                horizontal: colNum >= 6 && colNum <= 8 ? 'right' : 'left',
                vertical: 'middle',
            }
            if (colNum === 4) {
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: t.type === 'income' ? 'FFC6EFCE' : 'FFFFEBE9' },
                }
                cell.font = { bold: true, color: { argb: t.type === 'income' ? 'FF006100' : 'FF9C0006' } }
            }
            if (colNum === 6 || colNum === 8) cell.numFmt = '#,##0.00'
        })
    })

    txSheet.getColumn(1).width = 12
    txSheet.getColumn(2).width = 32
    txSheet.getColumn(3).width = 18
    txSheet.getColumn(4).width = 10
    txSheet.getColumn(5).width = 8
    txSheet.getColumn(6).width = 12
    txSheet.getColumn(7).width = 10
    txSheet.getColumn(8).width = 14
    txSheet.getColumn(9).width = 14
    txSheet.getColumn(10).width = 14
    txSheet.getColumn(11).width = 12
    txSheet.getColumn(12).width = 28
    txSheet.getColumn(13).width = 14
    txSheet.getColumn(14).width = 10

    const buffer = await workbook.xlsx.writeBuffer()
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ControlaT_Para_Contador_${format(new Date(), 'yyyy-MM-dd_HHmm')}.xlsx`
    link.click()
    URL.revokeObjectURL(url)
}
