// ═══════════════════════════════════════════════════════════════════════
// ControlaT — Servicio de Sincronización con Google Sheets y Excel
// ═══════════════════════════════════════════════════════════════════════

import { supabase } from './supabase'

const SUPABASE_PROJECT_URL = import.meta.env.VITE_SUPABASE_URL || 'https://iyynbbvlczbkbluwvycy.supabase.co'
const EDGE_FUNCTION_URL = `${SUPABASE_PROJECT_URL}/functions/v1/sync-sheets`

export interface SheetSyncUrls {
    baseUrl: string
    transactionsUrl: string
    budgetsUrl: string
    goalsUrl: string
    debtsUrl: string
    subscriptionsUrl: string
    accountsUrl: string
    summaryUrl: string
}

export const sheetSyncService = {
    /**
     * Obtiene o genera la llave criptográfica privada del usuario para sincronizar sus hojas.
     */
    async getOrCreateToken(): Promise<string | null> {
        try {
            const { data, error } = await supabase.rpc('get_or_create_sheet_sync_token')
            if (error) {
                console.error('[SheetSyncService] Error obteniendo token:', error)
                return null
            }
            return data as string
        } catch (err) {
            console.error('[SheetSyncService] Excepción obteniendo token:', err)
            return null
        }
    },

    /**
     * Revoca la llave actual y genera una nueva inmediatamente.
     */
    async regenerateToken(): Promise<string | null> {
        try {
            const { data, error } = await supabase.rpc('regenerate_sheet_sync_token')
            if (error) {
                console.error('[SheetSyncService] Error regenerando token:', error)
                return null
            }
            return data as string
        } catch (err) {
            console.error('[SheetSyncService] Excepción regenerando token:', err)
            return null
        }
    },

    /**
     * Construye las URLs de streaming CSV para cada módulo financiero.
     */
    getSyncUrls(token: string): SheetSyncUrls {
        const cleanToken = encodeURIComponent(token.trim())
        return {
            baseUrl: `${EDGE_FUNCTION_URL}?token=${cleanToken}`,
            transactionsUrl: `${EDGE_FUNCTION_URL}?token=${cleanToken}&tab=transactions&format=csv`,
            budgetsUrl: `${EDGE_FUNCTION_URL}?token=${cleanToken}&tab=budgets&format=csv`,
            goalsUrl: `${EDGE_FUNCTION_URL}?token=${cleanToken}&tab=goals&format=csv`,
            debtsUrl: `${EDGE_FUNCTION_URL}?token=${cleanToken}&tab=debts&format=csv`,
            subscriptionsUrl: `${EDGE_FUNCTION_URL}?token=${cleanToken}&tab=subscriptions&format=csv`,
            accountsUrl: `${EDGE_FUNCTION_URL}?token=${cleanToken}&tab=accounts&format=csv`,
            summaryUrl: `${EDGE_FUNCTION_URL}?token=${cleanToken}&tab=summary&format=csv`,
        }
    },

    /**
     * Genera la fórmula oficial para pegar en Google Sheets en la celda A1.
     */
    getGoogleSheetsFormula(tab: 'transactions' | 'budgets' | 'goals' | 'debts' | 'subscriptions' | 'accounts' | 'summary', token: string): string {
        const urls = this.getSyncUrls(token)
        const targetUrl = urls[`${tab}Url` as keyof SheetSyncUrls]
        return `=IMPORTDATA("${targetUrl}")`
    },

    /**
     * Genera y descarga un archivo Excel (.xlsx) oficial con diseño corporativo ControlaT,
     * fórmulas precargadas y conexión de datos configurada para el usuario.
     */
    /**
     * Genera y descarga un archivo Excel (.xlsx) oficial con diseño corporativo ControlaT,
     * completamente poblado con los datos reales del usuario en sus 7 módulos financieros.
     */
    async downloadOfficialExcelTemplate(_token?: string, userName?: string): Promise<void> {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('No hay sesión activa')

        const ExcelJS = (await import('exceljs')).default
        const workbook = new ExcelJS.Workbook()
        workbook.creator = 'ControlaT Finanzas'
        workbook.created = new Date()

        // 1. Obtener todos los datos reales del usuario en paralelo
        const [
            { data: txs },
            { data: budgets },
            { data: subs },
            { data: debts },
            { data: goals },
            { data: accounts }
        ] = await Promise.all([
            supabase
                .from('transactions')
                .select('id, date, created_at, type, amount, currency_code, exchange_rate, description, world, category:categories(name), account:accounts(name)')
                .eq('user_id', user.id)
                .is('mirror_of', null)
                .order('date', { ascending: false })
                .limit(2000),
            supabase
                .from('budgets')
                .select('id, amount, month, year, world, category:categories(name)')
                .eq('user_id', user.id)
                .order('year', { ascending: false })
                .order('month', { ascending: false }),
            supabase
                .from('subscriptions')
                .select('id, name, amount, currency_code, billing_cycle, next_billing_date, world')
                .eq('user_id', user.id)
                .order('amount', { ascending: false }),
            supabase
                .from('debts')
                .select('id, type, person_name, total_amount, remaining_amount, due_date, world')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false }),
            supabase
                .from('goals')
                .select('id, name, target_amount, current_amount, deadline, world')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false }),
            supabase
                .from('accounts')
                .select('id, name, type, currency, balance, world')
                .eq('user_id', user.id)
                .order('name', { ascending: true })
        ])

        const emeraldHeaderFill = {
            type: 'pattern' as const,
            pattern: 'solid' as const,
            fgColor: { argb: 'FF059669' }
        }

        // ══════════════════════════════════════════════════════════════════════
        // PESTAÑA 1: DASHBOARD EJECUTIVO
        // ══════════════════════════════════════════════════════════════════════
        const dashSheet = workbook.addWorksheet('Dashboard Ejecutivo', {
            views: [{ showGridLines: true }]
        })

        // Header Principal
        dashSheet.mergeCells('A1:F2')
        const dHead = dashSheet.getCell('A1')
        dHead.value = `🌱 CONTROLAT — RESUMEN FINANCIERO EJECUTIVO (${userName || 'Mis Finanzas'})`
        dHead.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }
        dHead.fill = emeraldHeaderFill
        dHead.alignment = { horizontal: 'center', vertical: 'middle' }

        // Tarjetas KPI
        const kpis = [
            { col: 'A', title: 'INGRESOS TOTALES (PEN)', formula: '=SUMIF(Movimientos!D:D,"Ingreso",Movimientos!J:J)', color: 'FF059669' },
            { col: 'C', title: 'GASTOS TOTALES (PEN)', formula: '=SUMIF(Movimientos!D:D,"Gasto",Movimientos!J:J)', color: 'FFE11D48' },
            { col: 'E', title: 'BALANCE NETO (PEN)', formula: '=A5-C5', color: 'FF2563EB' }
        ]

        kpis.forEach(k => {
            const titleCell = dashSheet.getCell(`${k.col}4`)
            titleCell.value = k.title
            titleCell.font = { bold: true, size: 9, color: { argb: 'FF475569' } }
            titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
            titleCell.alignment = { horizontal: 'center' }

            const valCell = dashSheet.getCell(`${k.col}5`)
            valCell.value = { formula: k.formula }
            valCell.font = { bold: true, size: 16, color: { argb: k.color } }
            valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
            valCell.numFmt = '"S/." #,##0.00'
            valCell.alignment = { horizontal: 'center' }
        })

        dashSheet.getColumn('A').width = 28
        dashSheet.getColumn('B').width = 10
        dashSheet.getColumn('C').width = 28
        dashSheet.getColumn('D').width = 10
        dashSheet.getColumn('E').width = 28
        dashSheet.getColumn('F').width = 10

        const getRelationName = (rel: any): string => {
            if (!rel) return ''
            if (Array.isArray(rel)) return rel[0]?.name || ''
            return rel.name || ''
        }

        // ══════════════════════════════════════════════════════════════════════
        // PESTAÑA 2: MOVIMIENTOS
        // ══════════════════════════════════════════════════════════════════════
        const movSheet = workbook.addWorksheet('Movimientos', { views: [{ showGridLines: true }] })
        const movHeaders = ['ID', 'Fecha', 'Mes', 'Tipo', 'Categoría', 'Cuenta', 'Monto Original', 'Moneda', 'Tipo Cambio', 'Monto en PEN', 'Descripción', 'Ámbito']
        const hRow1 = movSheet.addRow(movHeaders)
        hRow1.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
        hRow1.fill = emeraldHeaderFill
        hRow1.height = 24

        for (const t of txs || []) {
            const dStr = t.date || (t.created_at ? t.created_at.split('T')[0] : '')
            const mStr = dStr ? dStr.substring(0, 7) : ''
            const rate = Number(t.exchange_rate) || 1
            const amt = Number(t.amount) || 0
            const pen = t.currency_code === 'USD' ? amt * rate : amt

            movSheet.addRow([
                t.id,
                dStr,
                mStr,
                t.type === 'income' ? 'Ingreso' : (t.type === 'expense' ? 'Gasto' : 'Transferencia'),
                getRelationName(t.category) || 'Sin Categoría',
                getRelationName(t.account) || 'General',
                amt,
                t.currency_code || 'PEN',
                rate,
                pen,
                t.description || '',
                t.world === 'joint' ? 'Mancomunado' : 'Personal'
            ])
        }
        movHeaders.forEach((_, idx) => { movSheet.getColumn(idx + 1).width = 16 })
        movSheet.getColumn(11).width = 32

        // ══════════════════════════════════════════════════════════════════════
        // PESTAÑA 3: PRESUPUESTOS
        // ══════════════════════════════════════════════════════════════════════
        const bgSheet = workbook.addWorksheet('Presupuestos', { views: [{ showGridLines: true }] })
        const bgHeaders = ['ID', 'Año', 'Mes', 'Categoría', 'Presupuesto Asignado (PEN)', 'Ámbito']
        const hRow2 = bgSheet.addRow(bgHeaders)
        hRow2.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
        hRow2.fill = emeraldHeaderFill
        hRow2.height = 24

        for (const b of budgets || []) {
            bgSheet.addRow([
                b.id,
                b.year,
                b.month,
                getRelationName(b.category) || 'General',
                Number(b.amount || 0),
                b.world === 'joint' ? 'Mancomunado' : 'Personal'
            ])
        }
        bgHeaders.forEach((_, idx) => { bgSheet.getColumn(idx + 1).width = 20 })

        // ══════════════════════════════════════════════════════════════════════
        // PESTAÑA 4: SUSCRIPCIONES
        // ══════════════════════════════════════════════════════════════════════
        const subSheet = workbook.addWorksheet('Suscripciones', { views: [{ showGridLines: true }] })
        const subHeaders = ['ID', 'Servicio', 'Monto', 'Moneda', 'Ciclo', 'Costo Mensual Equiv. (PEN)', 'Próximo Cobro', 'Ámbito']
        const hRow3 = subSheet.addRow(subHeaders)
        hRow3.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
        hRow3.fill = emeraldHeaderFill
        hRow3.height = 24

        for (const s of subs || []) {
            const amt = Number(s.amount || 0)
            const cycle = (s.billing_cycle || 'monthly').toLowerCase()
            const monthly = cycle === 'yearly' ? amt / 12 : amt
            subSheet.addRow([
                s.id,
                s.name,
                amt,
                s.currency_code || 'PEN',
                cycle === 'yearly' ? 'Anual' : 'Mensual',
                monthly,
                s.next_billing_date || '—',
                s.world === 'joint' ? 'Mancomunado' : 'Personal'
            ])
        }
        subHeaders.forEach((_, idx) => { subSheet.getColumn(idx + 1).width = 22 })

        // ══════════════════════════════════════════════════════════════════════
        // PESTAÑA 5: DEUDAS Y COBROS
        // ══════════════════════════════════════════════════════════════════════
        const debtSheet = workbook.addWorksheet('Deudas y Cobros', { views: [{ showGridLines: true }] })
        const debtHeaders = ['ID', 'Tipo', 'Persona / Entidad', 'Monto Total', 'Saldo Pendiente', 'Amortizado', 'Vencimiento', 'Ámbito']
        const hRow4 = debtSheet.addRow(debtHeaders)
        hRow4.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
        hRow4.fill = emeraldHeaderFill
        hRow4.height = 24

        for (const d of debts || []) {
            const tot = Number(d.total_amount || 0)
            const rem = Number(d.remaining_amount || 0)
            debtSheet.addRow([
                d.id,
                d.type === 'owed_by_me' ? 'Por Pagar (Debo)' : 'Por Cobrar (Me deben)',
                d.person_name || 'Sin nombre',
                tot,
                rem,
                Math.max(0, tot - rem),
                d.due_date || '—',
                d.world === 'joint' ? 'Mancomunado' : 'Personal'
            ])
        }
        debtHeaders.forEach((_, idx) => { debtSheet.getColumn(idx + 1).width = 22 })

        // ══════════════════════════════════════════════════════════════════════
        // PESTAÑA 6: METAS DE AHORRO
        // ══════════════════════════════════════════════════════════════════════
        const goalSheet = workbook.addWorksheet('Metas de Ahorro', { views: [{ showGridLines: true }] })
        const goalHeaders = ['ID', 'Meta', 'Monto Objetivo', 'Monto Ahorrado', 'Faltante', '% Avance', 'Fecha Límite', 'Ámbito']
        const hRow5 = goalSheet.addRow(goalHeaders)
        hRow5.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
        hRow5.fill = emeraldHeaderFill
        hRow5.height = 24

        for (const g of goals || []) {
            const tgt = Number(g.target_amount || 0)
            const cur = Number(g.current_amount || 0)
            const pct = tgt > 0 ? `${Math.min(100, Math.round((cur / tgt) * 100))}%` : '0%'
            goalSheet.addRow([
                g.id,
                g.name,
                tgt,
                cur,
                Math.max(0, tgt - cur),
                pct,
                g.deadline || '—',
                g.world === 'joint' ? 'Mancomunado' : 'Personal'
            ])
        }
        goalHeaders.forEach((_, idx) => { goalSheet.getColumn(idx + 1).width = 20 })

        // ══════════════════════════════════════════════════════════════════════
        // PESTAÑA 7: CUENTAS Y SALDOS
        // ══════════════════════════════════════════════════════════════════════
        const accSheet = workbook.addWorksheet('Cuentas y Saldos', { views: [{ showGridLines: true }] })
        const accHeaders = ['ID', 'Nombre de Cuenta', 'Tipo', 'Moneda', 'Saldo Actual', 'Ámbito']
        const hRow6 = accSheet.addRow(accHeaders)
        hRow6.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
        hRow6.fill = emeraldHeaderFill
        hRow6.height = 24

        for (const a of accounts || []) {
            let typeLabel = 'Efectivo'
            if (a.type === 'bank') typeLabel = 'Cuenta Bancaria'
            if (a.type === 'credit_card') typeLabel = 'Tarjeta de Crédito'
            accSheet.addRow([
                a.id,
                a.name,
                typeLabel,
                a.currency || 'PEN',
                Number(a.balance || 0),
                a.world === 'joint' ? 'Mancomunado' : 'Personal'
            ])
        }
        accHeaders.forEach((_, idx) => { accSheet.getColumn(idx + 1).width = 22 })

        // ══════════════════════════════════════════════════════════════════════
        // DESCARGAR ARCHIVO EN EL NAVEGADOR
        // ══════════════════════════════════════════════════════════════════════
        const buffer = await workbook.xlsx.writeBuffer()
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
        const downloadUrl = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = downloadUrl
        a.download = `ControlaT_Finanzas_${new Date().toISOString().split('T')[0]}.xlsx`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(downloadUrl)
    }
}
