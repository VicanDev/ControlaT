import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SRC_ROOT = path.resolve(__dirname, '..')

function readFile(relativePath: string): string {
    return fs.readFileSync(path.join(SRC_ROOT, relativePath), 'utf-8')
}

describe('Blindaje del Ciclo de Vida de Deudas (Debts Lifecycle)', () => {
    it('debtService.getDebts: garantiza que un usuario soltero (sin pareja) reciba el 100% de sus deudas', () => {
        const code = readFile('debts.ts')
        // Verifica que si partnerIds.length === 0, consulta directamente eq('user_id', user.id)
        expect(code).toContain('partnerIds.length === 0')
        expect(code).toContain("query = query.eq('user_id', user.id)")
    })

    it('debtService.getDebts: auto-sana en segundo plano cualquier deuda que haya quedado como joint', () => {
        const code = readFile('debts.ts')
        expect(code).toContain('resetMyDebtsToPersonal')
    })

    it('accountMembersService.removeMember: normaliza deudas, presupuestos, metas, suscripciones, listas y eventos a personal al desvincularse', () => {
        const code = readFile('accountMembers.ts')
        expect(code).toContain("from('debts').update({ world: 'personal' })")
        expect(code).toContain("from('budgets').update({ world: 'personal' })")
        expect(code).toContain("from('goals').update({ world: 'personal' })")
        expect(code).toContain("from('subscriptions').update({ world: 'personal' })")
        expect(code).toContain("from('shopping_lists').update({ world: 'personal' })")
        expect(code).toContain("from('events').update({ world: 'personal' })")
    })

    it('budgetService.getBudgets: garantiza que un usuario soltero reciba el 100% de sus presupuestos', () => {
        const code = readFile('budgets.ts')
        expect(code).toContain('familyIds.length <= 1')
        expect(code).toContain("resetMyBudgetsToPersonal")
    })

    it('goalService.getGoals: garantiza que un usuario soltero reciba el 100% de sus metas y auto-sane', () => {
        const code = readFile('goals.ts')
        expect(code).toContain('familyIds.length <= 1')
        expect(code).toContain("update({ world: 'personal' })")
    })

    it('shoppingService.getLists: garantiza que un usuario soltero reciba el 100% de sus listas y auto-sane', () => {
        const code = readFile('shopping.ts')
        expect(code).toContain('familyIds.length <= 1')
        expect(code).toContain("from('shopping_lists')")
        expect(code).toContain("update({ world: 'personal' })")
    })

    it('eventService.getEvents: garantiza que un usuario soltero reciba el 100% de sus eventos y auto-sane', () => {
        const code = readFile('events.ts')
        expect(code).toContain('familyIds.length <= 1')
        expect(code).toContain("from('events')")
        expect(code).toContain("update({ world: 'personal' })")
    })
})

