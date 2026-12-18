import type { Transaction } from '../types'
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, subWeeks, subMonths, isWithinInterval } from 'date-fns'
import { convertAmount, type CurrencyCode } from '../context/CurrencyContext'


export interface Insight {
    id: string
    type: 'success' | 'warning' | 'info' | 'achievement'
    emoji: string
    title: string
    description: string
    metric?: string
    change?: number
}


/**
 * Helper to parse YYYY-MM-DD string to local Date object (00:00:00)
 * Avoids UTC timezone shift issues
 */
export function parseLocalDate(dateStr: string): Date {
    const [y, m, d] = dateStr.split('-').map(Number)
    return new Date(y, m - 1, d)
}

/**
 * Calculates intelligent insights from transaction data.
 * All monetary values are converted to the user's base currency.
 */
export function calculateInsights(
    transactions: Transaction[],
    currencySymbol: string = 'S/.',
    userCurrency: CurrencyCode = 'PEN',
    rates: Record<CurrencyCode, number> = {} as Record<CurrencyCode, number>
): Insight[] {
    const insights: Insight[] = []
    const now = new Date()

    // Get time ranges
    const thisWeekStart = startOfWeek(now, { weekStartsOn: 1 }) // Monday
    const thisWeekEnd = endOfWeek(now, { weekStartsOn: 1 })
    const lastWeekStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 })
    const lastWeekEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 })

    const thisMonthStart = startOfMonth(now)
    const thisMonthEnd = endOfMonth(now)
    const lastMonthStart = startOfMonth(subMonths(now, 1))
    const lastMonthEnd = endOfMonth(subMonths(now, 1))

    // Filter transactions by time periods
    const thisWeekTrans = transactions.filter(t =>
        isWithinInterval(parseLocalDate(t.date), { start: thisWeekStart, end: thisWeekEnd })
    )
    const lastWeekTrans = transactions.filter(t =>
        isWithinInterval(parseLocalDate(t.date), { start: lastWeekStart, end: lastWeekEnd })
    )
    const thisMonthTrans = transactions.filter(t =>
        isWithinInterval(parseLocalDate(t.date), { start: thisMonthStart, end: thisMonthEnd })
    )
    const lastMonthTrans = transactions.filter(t =>
        isWithinInterval(parseLocalDate(t.date), { start: lastMonthStart, end: lastMonthEnd })
    )

    function getTotal(trans: Transaction[], type: 'income' | 'expense'): number {
        return trans
            .filter(t => t.type === type)
            .reduce((sum, t) => {
                const txCurrency = (t.currency || userCurrency) as CurrencyCode
                return sum + convertAmount(Number(t.amount), txCurrency, userCurrency, rates)
            }, 0)
    }

    const thisWeekExpenses = getTotal(thisWeekTrans, 'expense')
    const lastWeekExpenses = getTotal(lastWeekTrans, 'expense')
    const thisMonthExpenses = getTotal(thisMonthTrans, 'expense')
    const lastMonthExpenses = getTotal(lastMonthTrans, 'expense')

    // const thisWeekIncome = getTotal(thisWeekTrans, 'income')
    const thisMonthIncome = getTotal(thisMonthTrans, 'income')
    const thisMonthSavings = thisMonthIncome - thisMonthExpenses

    // === INSIGHT 1: Weekly Spending Comparison ===
    if (lastWeekExpenses > 0) {
        const weekChange = ((thisWeekExpenses - lastWeekExpenses) / lastWeekExpenses) * 100

        if (weekChange > 20) {
            insights.push({
                id: 'week-spending-up',
                type: 'warning',
                emoji: '📈',
                title: 'Gastos semanales aumentaron',
                description: `Esta semana gastaste ${Math.abs(weekChange).toFixed(0)}% más que la semana pasada`,
                metric: `${currencySymbol} ${thisWeekExpenses.toFixed(2)}`,
                change: weekChange
            })
        } else if (weekChange < -20) {
            insights.push({
                id: 'week-spending-down',
                type: 'success',
                emoji: '🎉',
                title: '¡Semana económica!',
                description: `Redujiste tus gastos en ${Math.abs(weekChange).toFixed(0)}% vs semana pasada`,
                metric: `${currencySymbol} ${thisWeekExpenses.toFixed(2)}`,
                change: weekChange
            })
        }
    }

    // === INSIGHT 2: Monthly Savings ===
    if (thisMonthSavings > 0) {
        const savingsRate = (thisMonthSavings / thisMonthIncome) * 100
        insights.push({
            id: 'monthly-savings',
            type: 'achievement',
            emoji: '💰',
            title: `¡Ahorraste ${currencySymbol} ${thisMonthSavings.toFixed(2)} este mes!`,
            description: `Eso es ${savingsRate.toFixed(0)}% de tus ingresos`,
            metric: `${savingsRate.toFixed(0)}%`
        })
    } else if (thisMonthSavings < 0 && thisMonthIncome > 0) {
        insights.push({
            id: 'monthly-deficit',
            type: 'warning',
            emoji: '⚠️',
            title: 'Gastaste más de lo que ganaste',
            description: `Déficit de ${currencySymbol} ${Math.abs(thisMonthSavings).toFixed(2)} este mes`,
            metric: `${currencySymbol} ${Math.abs(thisMonthSavings).toFixed(2)}`
        })
    }

    // === INSIGHT 3: Category Analysis (Top Expense) ===
    const categoryTotals: { [key: string]: number } = {}
    thisMonthTrans.filter(t => t.type === 'expense').forEach(t => {
        const category = t.category?.name || 'Sin categoría'
        const txCurrency = (t.currency || userCurrency) as CurrencyCode
        categoryTotals[category] = (categoryTotals[category] || 0) + convertAmount(Number(t.amount), txCurrency, userCurrency, rates)
    })

    const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0]
    if (topCategory && topCategory[1] > 0) {
        const percentage = (topCategory[1] / thisMonthExpenses) * 100
        insights.push({
            id: 'top-category',
            type: 'info',
            emoji: '📊',
            title: `${topCategory[0]} es tu mayor gasto`,
            description: `Representa ${percentage.toFixed(0)}% de tus gastos este mes`,
            metric: `${currencySymbol} ${topCategory[1].toFixed(2)}`
        })
    }

    // === INSIGHT 4: Monthly Comparison ===
    if (lastMonthExpenses > 0) {
        const monthChange = ((thisMonthExpenses - lastMonthExpenses) / lastMonthExpenses) * 100

        if (monthChange > 30) {
            insights.push({
                id: 'month-spending-up',
                type: 'warning',
                emoji: '🔥',
                title: 'Gasto mensual alto',
                description: `Este mes gastaste ${Math.abs(monthChange).toFixed(0)}% más que el mes pasado`,
                metric: `+${Math.abs(monthChange).toFixed(0)}%`,
                change: monthChange
            })
        } else if (monthChange < -15) {
            insights.push({
                id: 'month-spending-down',
                type: 'success',
                emoji: '✨',
                title: '¡Mes controlado!',
                description: `Gastaste ${Math.abs(monthChange).toFixed(0)}% menos que el mes pasado`,
                metric: `-${Math.abs(monthChange).toFixed(0)}%`,
                change: monthChange
            })
        }
    }

    // === INSIGHT 5: Transaction Frequency ===
    const avgDailyTransactions = thisWeekTrans.length / 7
    if (avgDailyTransactions > 5) {
        insights.push({
            id: 'high-frequency',
            type: 'info',
            emoji: '📱',
            title: 'Actividad financiera alta',
            description: `Promedio de ${avgDailyTransactions.toFixed(1)} transacciones por día`,
            metric: `${thisWeekTrans.length} esta semana`
        })
    }

    // === INSIGHT 6: Streak Detection (Consecutive days with expenses) ===
    const dates = thisWeekTrans
        .filter(t => t.type === 'expense')
        .map(t => parseLocalDate(t.date).toDateString())
    const uniqueDates = [...new Set(dates)]

    if (uniqueDates.length >= 5 && uniqueDates.length <= 7) {
        insights.push({
            id: 'daily-spender',
            type: 'info',
            emoji: '🗓️',
            title: 'Has gastado todos los días',
            description: `${uniqueDates.length} días consecutivos con gastos esta semana`,
            metric: `${uniqueDates.length}/7 días`
        })
    } else if (uniqueDates.length <= 2 && thisWeekExpenses > 0) {
        insights.push({
            id: 'minimal-days',
            type: 'success',
            emoji: '🎯',
            title: 'Días de gasto minimizados',
            description: `Solo gastaste en ${uniqueDates.length} días esta semana`,
            metric: `${uniqueDates.length}/7 días`
        })
    }

    // Sort insights by priority (warnings first, then achievements, etc.)
    const priorityOrder = { warning: 1, achievement: 2, success: 3, info: 4 }
    insights.sort((a, b) => priorityOrder[a.type] - priorityOrder[b.type])

    // Return max 4 insights to avoid overwhelming
    return insights.slice(0, 4)
}

/**
 * Gets a motivational message based on the user's financial status
 */
export function getMotivationalMessage(transactions: Transaction[]): string {
    const thisMonthTrans = transactions.filter(t => {
        const date = parseLocalDate(t.date)
        const now = new Date()
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
    })

    const income = thisMonthTrans.filter(t => t.type === 'income').reduce((sum, t) => sum + Number(t.amount), 0)
    const expenses = thisMonthTrans.filter(t => t.type === 'expense').reduce((sum, t) => sum + Number(t.amount), 0)
    const balance = income - expenses

    if (balance > income * 0.3) {
        return "¡Excelente! Estás ahorrando más del 30% de tus ingresos 🚀"
    } else if (balance > 0) {
        return "Buen trabajo. Mantén el control de tus gastos 💪"
    } else if (balance === 0) {
        return "Estás gastando todo lo que ganas. Intenta ahorrar un poco 🎯"
    } else {
        return "Estás gastando más de lo que ganas. Es momento de ajustar 📉"
    }
}
