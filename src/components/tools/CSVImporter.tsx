import { useState, useRef, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Upload, Check, AlertCircle, X, FileSpreadsheet } from 'lucide-react'
import { Button } from '../ui/Button'
import { transactionService } from '../../services/transactions'
import type { Transaction } from '../../types'
import { v4 as uuidv4 } from 'uuid'
import { useAuth } from '../../context/AuthContext'
import Papa from 'papaparse'
import { useCurrency } from '../../context/CurrencyContext'
import { todayLocal } from '../../utils/dateParser'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

interface CSVImporterProps {
    onImportComplete: () => void
    onClose: () => void
}

export function CSVImporter({ onImportComplete, onClose }: CSVImporterProps) {
    const queryClient = useQueryClient()
    const { user } = useAuth()
    const { currency: userCurrency } = useCurrency()
    const [step, setStep] = useState<'upload' | 'preview' | 'importing'>('upload')
    const [previewData, setPreviewData] = useState<Partial<Transaction>[]>([])
    const [error, setError] = useState<string | null>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [defaultCategoryId, setDefaultCategoryId] = useState<string | null>(null)

    useEffect(() => {
        // Fetch standard category for default assignment
        transactionService.getCategories().then(cats => {
            const general = cats.find(c => ['general', 'otros', 'varios'].includes(c.name.toLowerCase()))
            setDefaultCategoryId(general?.id || null)
        }).catch(() => { })
    }, [])

    const parseRow = (row: any): Partial<Transaction> | null => {
        // Intelligent Column Mapping
        const dateVal = row['fecha'] || row['date'] || row['fec'] || row['fecha (yyyy-mm-dd)']
        const desc = row['descripcion'] || row['descripción'] || row['description'] || row['concepto']
        const amountVal = row['monto'] || row['amount'] || row['importe'] || row['valor']
        const typeStr = row['tipo'] || row['type'] || row['tipo (ingreso/gasto)'] || 'expense'
        const currency = row['moneda'] || row['currency'] || row['curr'] || 'PEN'
        const rateVal = row['tc'] || row['tasa'] || row['rate'] || row['exchange_rate'] || '1'

        if (!dateVal || amountVal === undefined || amountVal === null || amountVal === '') return null

        // Handle Amount (String or Number)
        let amount = 0
        if (typeof amountVal === 'number') {
            amount = amountVal
        } else {
            amount = parseFloat(String(amountVal).replace(/,/g, '').replace(/[^\d.-]/g, ''))
        }
        if (isNaN(amount)) return null

        let type: 'income' | 'expense' = 'expense'

        // Smart Type Detection
        if (amount < 0) {
            type = 'expense'
            amount = Math.abs(amount)
        } else if (String(typeStr).toLowerCase().includes('ingreso') || String(typeStr).toLowerCase().includes('income')) {
            type = 'income'
        }

        // Robust Date Parsing (siempre en fecha local YYYY-MM-DD para evitar bugs de zona horaria)
        let localDate = todayLocal()
        if (dateVal instanceof Date) {
            localDate = format(dateVal, 'yyyy-MM-dd')
        } else {
            const raw = String(dateVal).trim()
            if (raw.includes('/')) {
                const [d, m, y] = raw.split('/')
                if (d && m && y) {
                    // Asumimos formato DD/MM/YYYY
                    localDate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
                }
            } else {
                const parsed = new Date(raw)
                if (!Number.isNaN(parsed.getTime())) {
                    localDate = format(parsed, 'yyyy-MM-dd')
                }
            }
        }

        return {
            id: uuidv4(),
            date: localDate,
            description: desc || 'Importado via CSV/Excel',
            amount: amount,
            type: type,
            currency: String(currency).toUpperCase() as any,
            exchange_rate: parseFloat(String(rateVal)) || 1,
            category_id: null
        }
    }

    const processExcelFile = async (file: File) => {
        try {
            const buffer = await file.arrayBuffer()
            // Dynamic import to reduce initial bundle size
            const ExcelJS = (await import('exceljs')).default;
            const workbook = new ExcelJS.Workbook()
            await workbook.xlsx.load(buffer)
            const worksheet = workbook.getWorksheet(1)

            if (!worksheet) {
                setError('El archivo Excel no contiene hojas.')
                return
            }

            const data: any[] = []
            const headers: string[] = []

            // Get Headers from Row 1
            worksheet.getRow(1).eachCell((cell, colNumber) => {
                headers[colNumber] = (cell.value?.toString() || '').toLowerCase().trim()
            })

            // Parse Rows
            worksheet.eachRow((row, rowNumber) => {
                if (rowNumber === 1) return // Skip header

                const rowData: any = {}
                let hasData = false
                row.eachCell((cell, colNumber) => {
                    const header = headers[colNumber]
                    if (header) {
                        let val = cell.value
                        // ExcelJS Hyperlinks/RichText handling
                        if (val && typeof val === 'object') {
                            if ('text' in val) val = (val as any).text
                            else if ('result' in val) val = (val as any).result
                        }
                        rowData[header] = val
                        hasData = true
                    }
                })
                if (hasData) data.push(rowData)
            })

            const parsed = data.map(parseRow).filter(Boolean) as Partial<Transaction>[]

            if (parsed.length === 0) {
                setError('No se encontraron transacciones válidas en el Excel.')
                return
            }

            setPreviewData(parsed)
            setStep('preview')
            setError(null)
        } catch (err) {
            console.error(err)
            setError('Error al procesar el archivo Excel.')
        }
    }

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        if (file.name.endsWith('.xlsx')) {
            processExcelFile(file)
            return
        }

        if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
            setError('Por favor, sube un archivo CSV o Excel (.xlsx) válido.')
            return
        }

        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            transformHeader: (header: string) => header.toLowerCase().trim(),
            complete: (results: any) => {
                if (results.errors.length > 0) {
                    console.warn('CSV Parse Warnings:', results.errors)
                }

                try {
                    const parsed = results.data.map(parseRow).filter(Boolean) as Partial<Transaction>[]

                    if (parsed.length === 0) {
                        setError('No se encontraron transacciones válidas. Revisa las columnas.')
                        return
                    }

                    setPreviewData(parsed)
                    setStep('preview')
                    setError(null)
                } catch (err) {
                    setError('Error al procesar los datos. Verifica el formato.')
                }
            },
            error: (_err: any) => {
                setError('Error crítico al leer el archivo CSV.')
            }
        })
    }

    const confirmImport = async () => {
        setStep('importing')
        try {
            const transactionsToCreate = previewData.map(t => ({
                amount: Number(t.amount),
                category_id: defaultCategoryId,
                date: t.date || todayLocal(),
                description: t.description || 'Importado',
                type: t.type || 'expense',
                user_id: user?.id || '',
                currency: t.currency || 'PEN',
                exchange_rate: t.exchange_rate || 1
            }))

            await transactionService.bulkCreateTransactions(transactionsToCreate)
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
            onImportComplete()
            onClose()
        } catch (err: any) {
            // C7: Éxito parcial — las que se guardaron ya están en DB
            if (err?.success?.length) {
                queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                onImportComplete()
                onClose()
                toast.success(`Guardadas ${err.success.length} de ${err.success.length + (err.failed?.length || 0)}. Algunas filas fallaron.`)
            } else {
                setError('Hubo un error al guardar las transacciones.')
                setStep('preview')
            }
        }
    }

    const downloadTemplate = async () => {
        // Dynamic import to reduce initial bundle size
        const ExcelJS = (await import('exceljs')).default;
        const workbook = new ExcelJS.Workbook()
        workbook.creator = 'ControlaT'
        workbook.created = new Date()

        const sheet = workbook.addWorksheet('Plantilla Importación')

        // Define Columns with Widths
        sheet.columns = [
            { header: 'Fecha (YYYY-MM-DD)', key: 'date', width: 20 },
            { header: 'Descripción', key: 'description', width: 40 },
            { header: 'Monto', key: 'amount', width: 15 },
            { header: 'Tipo (ingreso/gasto)', key: 'type', width: 20 },
            { header: 'Moneda', key: 'currency', width: 10 },
        ]

        // Style Header Row
        const headerRow = sheet.getRow(1)
        headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 }
        headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } } // Indigo 600
        headerRow.alignment = { vertical: 'middle', horizontal: 'center' }
        headerRow.height = 30

        // Add Example Rows
        const today = todayLocal()
        sheet.addRow([today, 'Compra Supermercado', 150.00, 'gasto', userCurrency || 'PEN'])
        sheet.addRow([today, 'Honorarios Cliente', 2500.00, 'ingreso', userCurrency || 'PEN'])

        // Add borders to cells
        sheet.eachRow((row) => {
            row.eachCell((cell) => {
                cell.border = {
                    top: { style: 'thin' },
                    left: { style: 'thin' },
                    bottom: { style: 'thin' },
                    right: { style: 'thin' }
                }

                // Center align all except description
                if (cell.col !== '2') { // 2 is description
                    cell.alignment = { vertical: 'middle', horizontal: 'center' }
                } else {
                    cell.alignment = { vertical: 'middle', horizontal: 'left' }
                }
            })
        })

        // Generate Buffer
        const buffer = await workbook.xlsx.writeBuffer()
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `plantilla_controlat_${userCurrency}.xlsx`
        link.click()
        URL.revokeObjectURL(url)
    }

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold dark:text-white">Importar Transacciones</h2>
                <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:text-gray-400">
                    <X size={24} />
                </button>
            </div>

            {error && (
                <div className="mb-4 p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-2 text-sm">
                    <AlertCircle size={20} className="shrink-0" />
                    {error}
                </div>
            )}

            {step === 'upload' && (
                <div
                    className="border-2 border-dashed border-gray-300 dark:border-slate-700 rounded-3xl p-12 text-center hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}
                >
                    <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Upload size={32} />
                    </div>
                    <h3 className="font-bold text-lg mb-2 dark:text-white">Sube tu archivo CSV o Excel</h3>
                    <p className="text-gray-500 dark:text-gray-400 mb-6">Arrastra o haz clic para seleccionar</p>

                    <div className="flex gap-4 justify-center mb-6">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                                e.stopPropagation()
                                downloadTemplate()
                            }}
                        >
                            <FileSpreadsheet size={16} className="mr-2 text-green-600" />
                            Descargar Plantilla Excel
                        </Button>
                    </div>

                    <div className="text-xs text-gray-400 bg-gray-50 dark:bg-slate-800 p-3 rounded-lg max-w-sm mx-auto">
                        <p className="font-semibold mb-1">💡 Tip:</p>
                        <p>Usa la plantilla Excel para asegurar que tus datos se importen correctamente sin errores de formato.</p>
                    </div>

                    <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden"
                        accept=".csv, .xlsx"
                        onChange={handleFileUpload}
                    />
                </div>
            )}

            {step === 'preview' && (
                <div className="space-y-4">
                    <div className="max-h-[300px] overflow-y-auto border border-gray-200 dark:border-slate-700 rounded-xl">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-gray-400 font-medium sticky top-0">
                                <tr>
                                    <th className="p-3">Fecha</th>
                                    <th className="p-3">Descripción</th>
                                    <th className="p-3 text-right">Monto</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                                {previewData.slice(0, 50).map((row, i) => (
                                    <tr key={i} className="dark:text-gray-300">
                                        <td className="p-3">{row.date?.substring(0, 10)}</td>
                                        <td className="p-3">{row.description}</td>
                                        <td className={`p-3 text-right font-bold ${row.type === 'income' ? 'text-emerald-500' : 'text-red-500'}`}>
                                            {row.type === 'income' ? '+' : '-'}{row.amount}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {previewData.length > 50 && (
                            <div className="p-3 text-center text-xs text-gray-400 bg-gray-50 dark:bg-slate-800">
                                ... y {previewData.length - 50} filas más
                            </div>
                        )}
                    </div>

                    <div className="flex gap-3">
                        <Button variant="outline" className="flex-1" onClick={() => setStep('upload')}>
                            Volver
                        </Button>
                        <Button className="flex-1" onClick={confirmImport}>
                            <Check size={18} className="mr-2" />
                            Guardar {previewData.length} Transacciones
                        </Button>
                    </div>
                </div>
            )}

            {step === 'importing' && (
                <div className="py-12 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
                    <p className="text-gray-500 dark:text-gray-400">Procesando y guardando datos...</p>
                </div>
            )}
        </div>
    )
}
