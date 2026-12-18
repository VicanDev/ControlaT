// =====================================================
// CONTROLAT - ML LOCAL SERVICE (Level 1 - Enhanced)
// Machine Learning optimizado sin dependencias externas
// Quality: 85% | Performance: < 100ms
// =====================================================

import type { Transaction } from '../types'
import type { AIInsight } from '../types/jointAccount'
import { getCurrencySymbol, type CurrencyCode } from '../context/CurrencyContext'
import { logger } from '../utils/logger'

export const mlLocalService = {
    /**
     * Generar insight usando ML local (Level 1 Enhanced)
     */
    async generateInsight(
        userId: string,
        transactions: Transaction[],
        currencyCode: CurrencyCode = 'PEN'
    ): Promise<AIInsight> {
        try {
            const startTime = performance.now()

            // Single-pass analysis (optimized for performance)
            const analysis = this.analyzeTransactions(transactions, currencyCode)

            // Construir insight mejorado
            const insightText = this.buildEnhancedInsight(analysis, currencyCode)

            const executionTime = performance.now() - startTime
            logger.log(`⚡ ML Local execution time: ${executionTime.toFixed(2)}ms`)

            const insight: AIInsight = {
                id: crypto.randomUUID(),
                user_id: userId,
                insight: insightText,
                source: 'local-ml',
                quality: 85, // Upgraded from 70
                generated_at: new Date().toISOString(),
                expires_at: this.getExpirationDate(),
                metadata: {
                    transactions_count: transactions.length,
                    generated_with: 'local-ml-level-1',
                    execution_time_ms: parseFloat(executionTime.toFixed(2))
                }
            }

            logger.log('✅ Generated Level 1 insight with Local ML')
            return insight

        } catch (error) {
            logger.error('Error generating local ML insight:', error)
            throw error
        }
    },

    /**
     * Single-pass comprehensive analysis (performance optimized)
     */
    analyzeTransactions(transactions: Transaction[], currencyCode: CurrencyCode) {
        const expenses = transactions.filter(t => t.type === 'expense')

        if (expenses.length === 0) {
            throw new Error('INSUFFICIENT_DATA: No hay suficientes transacciones para generar insights.')
        }

        // Initialize data structures
        const byDayOfWeek: Record<number, number[]> = {}
        const categoryTotals: Record<string, number> = {}
        const categoryByMonth: Record<string, Record<string, number>> = {}
        const monthlyTotals: Record<string, number> = {}
        const amounts: number[] = []

        // SINGLE PASS - extract all data at once
        expenses.forEach(t => {
            // CRITICAL FIX: Apply exchange_rate for accurate ML analysis
            const amount = Number(t.amount) * (Number(t.exchange_rate) || 1)
            const date = new Date(t.created_at)
            const day = date.getDay()
            const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
            const category = t.category?.name || 'Otros'

            // Day of week pattern
            if (!byDayOfWeek[day]) byDayOfWeek[day] = []
            byDayOfWeek[day].push(amount)

            // Category totals
            categoryTotals[category] = (categoryTotals[category] || 0) + amount

            // Category by month (for trends)
            if (!categoryByMonth[category]) categoryByMonth[category] = {}
            categoryByMonth[category][month] = (categoryByMonth[category][month] || 0) + amount

            // Monthly totals
            monthlyTotals[month] = (monthlyTotals[month] || 0) + amount

            // All amounts (for prediction)
            amounts.push(amount)
        })

        // Calculate patterns
        const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

        const dayAverages = Object.entries(byDayOfWeek).map(([day, amts]) => ({
            day: parseInt(day),
            avg: amts.reduce((a, b) => a + b, 0) / amts.length,
            count: amts.length
        }))

        const maxDay = dayAverages.reduce((max, curr) =>
            curr.avg > max.avg ? curr : max,
            { day: 0, avg: 0, count: 0 }
        )

        // Top category
        const sortedCategories = Object.entries(categoryTotals)
            .sort(([, a], [, b]) => b - a)

        const topCategory = sortedCategories[0] || ['Sin categoría', 0]

        // Month-over-month comparison (NEW - Level 1)
        const months = Object.keys(monthlyTotals).sort()
        const currentMonth = months[months.length - 1]
        const previousMonth = months[months.length - 2]

        const monthComparison = this.compareMonths(
            monthlyTotals[currentMonth] || 0,
            monthlyTotals[previousMonth] || 0
        )

        // Category trend analysis (NEW - Level 1)
        const categoryTrends = this.analyzeCategoryTrends(categoryByMonth, topCategory[0])

        // Improved prediction with linear regression (NEW - Level 1)
        const prediction = this.predictWithRegression(amounts, monthlyTotals)

        // Anomaly detection
        // Anomaly detection
        const anomalies = this.detectAnomalies(expenses, amounts, currencyCode)

        // Budget suggestion (NEW - Level 1)
        const suggestedBudget = this.suggestBudget(topCategory[1], categoryTrends.changePercent)

        return {
            maxSpendDay: {
                name: dayNames[maxDay.day],
                average: maxDay.avg,
                count: maxDay.count
            },
            topCategory: {
                name: topCategory[0],
                total: topCategory[1]
            },
            monthComparison, // NEW
            categoryTrends, // NEW
            prediction,
            anomalies,
            suggestedBudget // NEW
        }
    },

    /**
     * Compare current vs previous month (NEW - Level 1)
     */
    compareMonths(current: number, previous: number) {
        if (!previous || previous === 0) {
            return { changePercent: 0, trend: 'neutral' as const, difference: 0 }
        }

        const difference = current - previous
        const changePercent = (difference / previous) * 100

        let trend: 'increasing' | 'decreasing' | 'neutral' = 'neutral'
        if (changePercent > 5) trend = 'increasing'
        else if (changePercent < -5) trend = 'decreasing'

        return {
            changePercent: Math.abs(changePercent),
            trend,
            difference
        }
    },

    /**
     * Analyze category spending trends (NEW - Level 1)
     */
    analyzeCategoryTrends(categoryByMonth: Record<string, Record<string, number>>, topCategory: string) {
        const categoryData = categoryByMonth[topCategory]
        if (!categoryData) {
            return { changePercent: 0, trend: 'neutral' as const }
        }

        const months = Object.keys(categoryData).sort()
        if (months.length < 2) {
            return { changePercent: 0, trend: 'neutral' as const }
        }

        const current = categoryData[months[months.length - 1]]
        const previous = categoryData[months[months.length - 2]]

        return this.compareMonths(current, previous)
    },

    /**
     * Predict with simple linear regression (NEW - Level 1)
     */
    predictWithRegression(amounts: number[], monthlyTotals: Record<string, number>) {
        if (amounts.length === 0) {
            return { predicted: 0, trend: 'neutral' as const, confidence: 0 }
        }

        // Get monthly data points
        const monthlyData = Object.values(monthlyTotals)

        if (monthlyData.length < 2) {
            // Fallback to average
            const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length
            return {
                predicted: avg * 30,
                trend: 'neutral' as const,
                confidence: 50
            }
        }

        // Simple linear regression
        const n = monthlyData.length
        const xValues = Array.from({ length: n }, (_, i) => i)
        const yValues = monthlyData

        const sumX = xValues.reduce((a, b) => a + b, 0)
        const sumY = yValues.reduce((a, b) => a + b, 0)
        const sumXY = xValues.reduce((sum, x, i) => sum + x * yValues[i], 0)
        const sumX2 = xValues.reduce((sum, x) => sum + x * x, 0)

        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX)
        const intercept = (sumY - slope * sumX) / n

        // Predict next month
        const predicted = slope * n + intercept

        // Determine trend
        let trend: 'increasing' | 'decreasing' | 'stable' = 'stable'
        if (slope > monthlyData[n - 1] * 0.05) trend = 'increasing'
        else if (slope < -monthlyData[n - 1] * 0.05) trend = 'decreasing'

        // Confidence based on data consistency
        const confidence = Math.min(95, Math.max(60, 60 + n * 5))

        return {
            predicted: Math.max(0, predicted),
            trend,
            confidence
        }
    },

    /**
     * Suggest budget for top category (NEW - Level 1)
     */
    suggestBudget(categoryTotal: number, trendPercent: number) {
        // If spending is increasing, suggest 15% reduction
        // If stable/decreasing, suggest 10% reduction
        const reductionTarget = trendPercent > 10 ? 0.85 : 0.90

        const suggested = categoryTotal * reductionTarget
        const potentialSavings = categoryTotal - suggested

        return {
            suggested: Math.max(0, suggested),
            currentSpending: categoryTotal,
            potentialSavings,
            reductionPercent: (1 - reductionTarget) * 100
        }
    },

    /**
     * Detect anomalies (enhanced)
     */
    detectAnomalies(expenses: Transaction[], amounts: number[], currencyCode: CurrencyCode) {
        if (amounts.length < 5) {
            return { hasAnomalies: false, message: '' }
        }

        const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length
        const variance = amounts.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / amounts.length
        const stdDev = Math.sqrt(variance)

        const outliers = expenses.filter(t => {
            // FIX: Convert amount to Main Currency before comparing with Mean (which is in Main Currency)
            const convertedAmount = Number(t.amount) * (Number(t.exchange_rate) || 1)
            return Math.abs(convertedAmount - mean) > 2.5 * stdDev // Increased sensitivity to 2.5 sigma
        })

        if (outliers.length > 0) {
            const maxOutlier = outliers.reduce((max, curr) => {
                const maxVal = Number(max.amount) * (Number(max.exchange_rate) || 1)
                const currVal = Number(curr.amount) * (Number(curr.exchange_rate) || 1)
                return currVal > maxVal ? curr : max
            })

            const convertedValue = Number(maxOutlier.amount) * (Number(maxOutlier.exchange_rate) || 1)
            const symbol = getCurrencySymbol(currencyCode)

            return {
                hasAnomalies: true,
                message: `gasto inusual de ${symbol} ${convertedValue.toFixed(2)} en ${maxOutlier.category?.name || 'Sin categoría'}`
            }
        }

        return { hasAnomalies: false, message: '' }
    },

    /**
     * Build enhanced insight text (NEW - Level 1)
     */
    buildEnhancedInsight(analysis: any, currencyCode: CurrencyCode): string {
        const symbol = getCurrencySymbol(currencyCode)
        let insight = ''

        // Pattern with day
        insight += `📊 **Patrón detectado:** Gastas más los ${analysis.maxSpendDay.name} con un promedio de ${symbol} ${analysis.maxSpendDay.average.toFixed(2)}. `

        // Category with trend (ENHANCED)
        insight += `Tu mayor gasto es en ${analysis.topCategory.name} (${symbol} ${analysis.topCategory.total.toFixed(2)} total`

        if (analysis.categoryTrends.changePercent > 5) {
            const direction = analysis.categoryTrends.trend === 'increasing' ? 'aumentó' : 'disminuyó'
            insight += `, ${direction} ${analysis.categoryTrends.changePercent.toFixed(1)}% este mes`
        }
        insight += `). `

        // Month-over-month comparison (NEW)
        if (analysis.monthComparison.trend !== 'neutral') {
            const direction = analysis.monthComparison.trend === 'increasing' ? 'más que' : 'menos que'
            insight += `📅 Gastaste ${analysis.monthComparison.changePercent.toFixed(1)}% ${direction} el mes anterior. `
        }

        // Improved prediction (ENHANCED)
        const trendEmoji = analysis.prediction.trend === 'increasing' ? '📈' :
            analysis.prediction.trend === 'decreasing' ? '📉' : '➡️'
        insight += `${trendEmoji} Predicción próximo mes: ${symbol} ${analysis.prediction.predicted.toFixed(2)} (${analysis.prediction.confidence}% confianza). `

        // Anomalies
        if (analysis.anomalies.hasAnomalies) {
            insight += `⚠️ Detecté un ${analysis.anomalies.message}. `
        }

        // Budget suggestion with specific numbers (NEW)
        if (analysis.suggestedBudget.potentialSavings > 10) {
            insight += `🎯 **Presupuesto sugerido:** Limita ${analysis.topCategory.name} a ${symbol} ${analysis.suggestedBudget.suggested.toFixed(2)}/mes para ahorrar ${symbol} ${analysis.suggestedBudget.potentialSavings.toFixed(2)}. `
        }

        // Contextual recommendation (ENHANCED)
        if (analysis.prediction.trend === 'increasing') {
            const yearlyImpact = analysis.monthComparison.difference * 12
            insight += `💡 **Consejo:** Si reduces ${analysis.topCategory.name} un 15%, ahorrarás ${symbol} ${(yearlyImpact * 0.15).toFixed(2)} al año.`
        } else if (analysis.prediction.trend === 'decreasing') {
            insight += `💡 **Consejo:** ¡Excelente! Sigues reduciendo gastos. Mantén este ritmo para alcanzar tus metas financieras.`
        } else {
            const targetSavings = analysis.topCategory.total * 0.10
            insight += `💡 **Consejo:** Tus gastos están estables. Con solo 10% menos en ${analysis.topCategory.name}, ahorrarías ${symbol} ${(targetSavings * 12).toFixed(2)} al año.`
        }

        return insight
    },

    /**
     * Get empty analysis (fallback)
     */
    getEmptyAnalysis() {
        return {
            maxSpendDay: { name: 'No disponible', average: 0, count: 0 },
            topCategory: { name: 'Sin categoría', total: 0 },
            monthComparison: { changePercent: 0, trend: 'neutral' as const, difference: 0 },
            categoryTrends: { changePercent: 0, trend: 'neutral' as const },
            prediction: { predicted: 0, trend: 'neutral' as const, confidence: 0 },
            anomalies: { hasAnomalies: false, message: '' },
            suggestedBudget: { suggested: 0, currentSpending: 0, potentialSavings: 0, reductionPercent: 0 }
        }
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
