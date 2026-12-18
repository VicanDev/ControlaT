/**
 * =====================================================
 * CONTROLAT - DATA VAULT (Exportador de Privacidad)
 * 'Tus datos son tuyos, llévatelos cuando quieras'
 * Exporta las 11 tablas del usuario en JSON/CSV
 * =====================================================
 */

import { supabase } from './supabase'
import { accountMembersService } from './accountMembers'
import { transactionService } from './transactions'
import { subscriptionService } from './subscriptions'
import { accountService } from './accounts'
import { debtService } from './debts'
import { eventService } from './events'
import { goalService } from './goals'
import { profileService } from './profile'
import { shoppingService } from './shopping'
import { format } from 'date-fns'

export type ExportFormat = 'json' | 'csv'

export interface DataVaultExport {
    version: number
    exportedAt: string
    tables: Record<string, unknown[]>
}

export async function exportDataVault(userId: string, format: ExportFormat): Promise<Blob> {
    const familyIds = await accountMembersService.getAccountFamilyIds(userId)

    const [
        profile,
        accounts,
        categories,
        transactions,
        subscriptions,
        budgets,
        goals,
        events,
        debts,
        shoppingLists,
    ] = await Promise.all([
        profileService.getProfile(),
        accountService.getAccounts(userId),
        supabase.from('categories').select('*').in('user_id', familyIds).then((r) => r.data ?? []),
        transactionService.getTransactions(10000),
        subscriptionService.getSubscriptions(),
        supabase.from('budgets').select('*').eq('user_id', userId).then((r) => r.data ?? []),
        goalService.getGoals(),
        eventService.getEvents(),
        debtService.getDebts(),
        shoppingService.getLists(),
    ])

    const shoppingItems: unknown[] = []
    for (const list of shoppingLists as { id: string }[]) {
        const items = await shoppingService.getItems(list.id)
        shoppingItems.push(...items)
    }

    const data: DataVaultExport = {
        version: 1,
        exportedAt: new Date().toISOString(),
        tables: {
            profiles: profile ? [profile] : [],
            accounts: accounts ?? [],
            categories: categories ?? [],
            transactions: transactions ?? [],
            subscriptions: subscriptions ?? [],
            budgets: budgets ?? [],
            goals: goals ?? [],
            events: events ?? [],
            debts: debts ?? [],
            shopping_lists: shoppingLists ?? [],
            shopping_items: shoppingItems,
        },
    }

    if (format === 'json') {
        return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    }

    const csvContent = Object.entries(data.tables)
        .map(([tableName, rows]) => {
            if (!rows.length) return `# ${tableName}\n(empty)\n`
            const headers = Object.keys(rows[0] as object).join(',')
            const body = (rows as Record<string, unknown>[])
                .map((r) => Object.values(r).map((v) => (typeof v === 'string' && v.includes(',') ? `"${v}"` : v)).join(','))
                .join('\n')
            return `# ${tableName}\n${headers}\n${body}\n`
        })
        .join('\n')

    return new Blob([csvContent], { type: 'text/csv;charset=utf-8' })
}

export function downloadDataVault(blob: Blob, exportFormat: ExportFormat): void {
    const ext = exportFormat === 'json' ? 'json' : 'csv'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `controlat-datavault-${format(new Date(), 'yyyy-MM-dd-HHmm')}.${ext}`
    a.click()
    URL.revokeObjectURL(a.href)
}
