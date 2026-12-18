/**
 * Auditoría de Blindaje RLS (Privacidad)
 * Verifica que las consultas filtren por usuario autenticado.
 * Inaceptable: procesar datos de otro usuario.
 */
import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SRC_ROOT = path.resolve(__dirname, '../../..')

function readFile(relativePath: string): string {
    return fs.readFileSync(path.join(SRC_ROOT, relativePath), 'utf-8')
}

describe('RLS Audit - Privacidad de Datos', () => {
    it('transactionService.getTransactionsByAccount: filtra por user_id vía familyIds', () => {
        const code = readFile('services/transactions.ts')
        expect(code).toContain('getUser()')
        expect(code).toContain('getAccountFamilyIds(user.id)')
        expect(code).toContain(".in('user_id', familyIds)")
        expect(code).toContain(".eq('account_id', accountId)")
    })

    it('transactionService.getTransactions: filtra por familyIds', () => {
        const code = readFile('services/transactions.ts')
        expect(code).toContain('getAccountFamilyIds')
        expect(code).toContain("'user_id'")
    })

    it('useAgentInsights: usa user.id del contexto de auth', () => {
        const code = readFile('hooks/useAgentInsights.ts')
        expect(code).toContain('if (!user)')
        expect(code).toContain('user.id')
        expect(code).toContain('enabled: !!user && !!currency')
    })

    it('subscriptionService.getSubscriptions: filtra por familyIds', () => {
        const code = readFile('services/subscriptions.ts')
        expect(code).toContain('getAccountFamilyIds')
        expect(code).toContain(".in('user_id', familyIds)")
    })

    it('accountService.getAccounts: filtra por familyIds', () => {
        const code = readFile('services/accounts.ts')
        expect(code).toContain('getAccountFamilyIds')
        expect(code).toContain(".in('user_id', familyIds)")
    })

    it('goalService.getGoals: filtra por familyIds', () => {
        const code = readFile('services/goals.ts')
        expect(code).toContain('getAccountFamilyIds')
        expect(code).toContain(".in('user_id', familyIds)")
    })

    it('debtService.getDebts: filtra por familyIds', () => {
        const code = readFile('services/debts.ts')
        expect(code).toContain('getAccountFamilyIds')
        expect(code).toContain(".in('user_id', familyIds)")
    })
})
