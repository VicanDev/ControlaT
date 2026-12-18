import { supabase } from './supabase'
import type { Transaction } from '../types'
import type { AIInsight } from '../types/jointAccount'
import { getCurrencySymbol, type CurrencyCode } from '../context/CurrencyContext'
import { format } from 'date-fns'
import { logger } from '../utils/logger'

export const basicStatsService = {
    /**
     * Obtener estadísticas bancarias (Bank-Grade) desde el servidor
     */
    async getBankGradeStats(
        userId: string,
        startDate: Date,
        endDate: Date,
        targetCurrency: CurrencyCode
    ) {
        try {
            const { data, error } = await supabase
                .rpc('get_bank_grade_stats', {
                    p_user_id: userId,
                    p_start_date: format(startDate, 'yyyy-MM-dd'),
                    p_end_date: format(endDate, 'yyyy-MM-dd'),
                    p_target_currency: targetCurrency
                })

            if (error) throw error

            // Map keys from DB to JS camelCase
            const result = data[0]
            return {
                income: Number(result.total_income || 0),
                expense: Number(result.total_expense || 0),
                balance: Number(result.balance || 0),
                transactionCount: Number(result.transaction_count || 0)
            }
        } catch (error) {
            console.error('Error fetching bank-grade stats:', error)
            throw error
        }
    },

    /**
     * Generar insight usando solo estadísticas básicas
     */
    async generateInsight(
        userId: string,
        transactions: Transaction[],
        currencyCode: CurrencyCode
    ): Promise<AIInsight> {
        try {
            // Validate sufficient data
            if (transactions.length === 0) {
                throw new Error('INSUFFICIENT_DATA: No hay suficientes transacciones para generar insights.')
            }

            // Get stats from DB (Safe & Precise)
            // Use current month range
            const now = new Date()
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
            const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)

            const stats = await this.getBankGradeStats(userId, startOfMonth, endOfMonth, currencyCode)

            // Note: topCategory still calculated locally from the passed transactions 
            // array as it's for display/advice, but totals come from DB.
            const localStats = this.calculateStats(transactions)
            const insightText = this.buildInsight({ ...stats, topCategory: localStats.topCategory }, currencyCode)

            const insight: AIInsight = {
                id: crypto.randomUUID(),
                user_id: userId,
                insight: insightText,
                source: 'basic',
                quality: 40,
                generated_at: new Date().toISOString(),
                expires_at: this.getExpirationDate(),
                metadata: {
                    transactions_count: transactions.length,
                    generated_with: 'bank-grade-stats-rpc'
                }
            }

            logger.log('✅ Generated insight with Bank-Grade Stats')
            return insight

        } catch (error) {
            logger.error('Error generating basic stats insight:', error)
            throw error
        }
    },

    /**
     * Calcular estadísticas básicas (Legacy fallback/utility).
     * Uses raw amounts (already in each transaction's currency).
     */
    calculateStats(transactions: Transaction[]) {
        const income = transactions
            .filter(t => t.type === 'income')
            .reduce((sum: number, t: Transaction) => sum + Number(t.amount), 0)

        const expense = transactions
            .filter(t => t.type === 'expense')
            .reduce((sum: number, t: Transaction) => sum + Number(t.amount), 0)

        const balance = income - expense

        const expenseTransactions = transactions.filter(t => t.type === 'expense')
        const avgExpense = expenseTransactions.length > 0
            ? expense / expenseTransactions.length
            : 0

        const categoryTotals: Record<string, number> = {}
        expenseTransactions.forEach((t: Transaction) => {
            const cat = (typeof t.category === 'object' ? t.category?.name : t.category) || 'Otros'
            categoryTotals[cat] = (categoryTotals[cat] || 0) + Number(t.amount)
        })

        const topCategory = Object.entries(categoryTotals)
            .sort(([, a], [, b]) => b - a)[0]

        return {
            income,
            expense,
            balance,
            avgExpense,
            transactionCount: transactions.length,
            topCategory: {
                name: topCategory?.[0] || 'Sin categoría',
                amount: topCategory?.[1] || 0
            }
        }
    },

    /**
     * Construir texto del insight
     */
    buildInsight(stats: any, currencyCode: CurrencyCode): string {
        const symbol = getCurrencySymbol(currencyCode)
        let insight = ''

        // Resumen general
        insight += `📊 **Resumen Financiero (Preciso):**\n\n`
        insight += `💰 Ingresos: ${symbol} ${stats.income.toFixed(2)}\n`
        insight += `💸 Gastos: ${symbol} ${stats.expense.toFixed(2)}\n`
        insight += `${stats.balance >= 0 ? '✅' : '⚠️'} Balance: ${symbol} ${stats.balance.toFixed(2)}\n\n`

        // Categoría top
        if (stats.topCategory) {
            insight += `🏆 Categoría con más gasto: ${stats.topCategory.name} (${symbol} ${stats.topCategory.amount.toFixed(2)})\n\n`
        }

        // Consejo básico
        if (stats.balance < 0) {
            insight += `💡 Tus gastos superan tus ingresos. Considera reducir gastos.`
        } else if (stats.balance > 0) {
            insight += `💡 ¡Buen trabajo! Tienes un balance positivo. Considera ahorrar parte del excedente.`
        } else {
            insight += `💡 Tus ingresos y gastos están equilibrados. Intenta crear un margen de ahorro.`
        }

        return insight
    },

    /**
     * Obtener fecha de expiración (24 horas)
     */
    getExpirationDate(): string {
        const date = new Date()
        date.setHours(date.getHours() + 24)
        return date.toISOString()
    }
}

