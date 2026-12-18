// =====================================================
// SMART DEBT SERVICES - ML & Predictions
// Local ML algorithms for payment predictions (zero cost)
// =====================================================

import type { Debt } from '../types/debt'
import { parseDateLocal } from './dateParser'

export interface PaymentPrediction {
    predictedDate: Date
    confidence: number // 0-100
    reasoning: string
}

export interface ContactStatistics {
    totalDebts: number
    paidOnTime: number
    paidLate: number
    neverPaid: number
    averageDaysToPayment: number
    trustScore: number
}

/**
 * ML-based payment prediction (runs locally, <10ms)
 */
export function predictPaymentDate(
    debt: Debt,
    historicalDebts: Debt[]
): PaymentPrediction {
    // Filter debts from same person
    const personHistory = historicalDebts.filter(
        d => d.person.toLowerCase() === debt.person.toLowerCase() &&
            d.status === 'paid' &&
            d.paid_at
    )

    // No history = use default (30 days)
    if (personHistory.length === 0) {
        const predictedDate = new Date(debt.created_at)
        predictedDate.setDate(predictedDate.getDate() + 30)

        return {
            predictedDate,
            confidence: 30,
            reasoning: 'Sin historial previo. Estimación: 30 días (promedio general)'
        }
    }

    // Calculate days to payment for each historical debt
    const daysToPayment = personHistory.map(d => {
        const created = new Date(d.created_at)
        const paid = new Date(d.paid_at!)
        return Math.floor((paid.getTime() - created.getTime()) / (1000 * 60 * 60 * 24))
    })

    // Average days
    const avgDays = daysToPayment.reduce((a, b) => a + b, 0) / daysToPayment.length

    // Standard deviation (measure of consistency)
    const variance = daysToPayment.reduce((sum, days) => {
        return sum + Math.pow(days - avgDays, 2)
    }, 0) / daysToPayment.length
    const stdDev = Math.sqrt(variance)

    // Confidence based on:
    // - Number of historical records (more = better)
    // - Consistency of payments (lower stdDev = better)
    const dataConfidence = Math.min(95, 30 + personHistory.length * 10)
    const consistencyPenalty = Math.min(30, stdDev / avgDays * 100)
    const confidence = Math.max(30, dataConfidence - consistencyPenalty)

    // Predicted date
    const predictedDate = new Date(debt.created_at)
    predictedDate.setDate(predictedDate.getDate() + Math.round(avgDays))

    const reasoning = `Basado en ${personHistory.length} ${personHistory.length === 1 ? 'préstamo previo' : 'préstamos previos'}. ${debt.person} suele pagar en ${Math.round(avgDays)} días.`

    return {
        predictedDate,
        confidence: Math.round(confidence),
        reasoning
    }
}

/**
 * Calculate contact statistics and trust score
 */
export function calculateContactStats(
    person: string,
    allDebts: Debt[]
): ContactStatistics {
    const personDebts = allDebts.filter(
        d => d.person.toLowerCase() === person.toLowerCase()
    )

    const totalDebts = personDebts.length
    // due_date es YYYY-MM-DD: usar parseDateLocal para evitar desplazamiento UTC
    const paidOnTime = personDebts.filter(d =>
        d.status === 'paid' &&
        d.paid_at &&
        d.due_date &&
        new Date(d.paid_at) <= parseDateLocal(d.due_date)
    ).length

    const paidLate = personDebts.filter(d =>
        d.status === 'paid' &&
        d.paid_at &&
        d.due_date &&
        new Date(d.paid_at) > parseDateLocal(d.due_date)
    ).length

    const neverPaid = personDebts.filter(d =>
        d.status === 'pending' &&
        d.due_date &&
        parseDateLocal(d.due_date) < new Date()
    ).length

    // Average days to payment
    const paidDebts = personDebts.filter(d => d.status === 'paid' && d.paid_at)
    let averageDaysToPayment = 0
    if (paidDebts.length > 0) {
        const totalDays = paidDebts.reduce((sum, d) => {
            const created = new Date(d.created_at)
            const paid = new Date(d.paid_at!)
            return sum + Math.floor((paid.getTime() - created.getTime()) / (1000 * 60 * 60 * 24))
        }, 0)
        averageDaysToPayment = totalDays / paidDebts.length
    }

    // Trust score calculation (0-100)
    let trustScore = 50 // Base score
    trustScore += paidOnTime * 10
    trustScore -= paidLate * 5
    trustScore -= neverPaid * 15
    trustScore = Math.max(0, Math.min(100, trustScore))

    return {
        totalDebts,
        paidOnTime,
        paidLate,
        neverPaid,
        averageDaysToPayment: Math.round(averageDaysToPayment),
        trustScore
    }
}

/**
 * Calculate interest amount
 */
export function calculateInterest(
    principal: number,
    rate: number, // annual percentage
    type: 'none' | 'simple' | 'compound',
    startDate: Date,
    endDate: Date
): number {
    if (type === 'none' || rate === 0) return 0

    const daysElapsed = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
    const yearsElapsed = daysElapsed / 365

    if (type === 'simple') {
        // Simple interest: I = P * r * t
        return principal * (rate / 100) * yearsElapsed
    } else if (type === 'compound') {
        // Compound interest (monthly): A = P(1 + r/12)^(12t)
        const months = daysElapsed / 30
        const compoundAmount = principal * Math.pow(1 + (rate / 100 / 12), months)
        return compoundAmount - principal
    }

    return 0
}

/**
 * Calculate total amount with interest
 */
export function calculateTotalWithInterest(
    principal: number,
    rate: number,
    type: 'none' | 'simple' | 'compound',
    startDate: Date,
    endDate: Date = new Date()
): number {
    const interest = calculateInterest(principal, rate, type, startDate, endDate)
    return principal + interest
}

/**
 * Suggest optimal due date based on person's history
 */
export function suggestDueDate(
    person: string,
    _amount: number,
    historicalDebts: Debt[]
): { suggestedDate: Date, reasoning: string } {
    const personHistory = historicalDebts.filter(
        d => d.person.toLowerCase() === person.toLowerCase() &&
            d.status === 'paid' &&
            d.paid_at
    )

    if (personHistory.length === 0) {
        const suggestedDate = new Date()
        suggestedDate.setDate(suggestedDate.getDate() + 30)
        return {
            suggestedDate,
            reasoning: 'Sin historial. Sugerencia estándar: 30 días'
        }
    }

    // Calculate average days to payment
    const daysToPayment = personHistory.map(d => {
        const created = new Date(d.created_at)
        const paid = new Date(d.paid_at!)
        return Math.floor((paid.getTime() - created.getTime()) / (1000 * 60 * 60 * 24))
    })

    const avgDays = daysToPayment.reduce((a, b) => a + b, 0) / daysToPayment.length

    // Add buffer for reliability
    const bufferDays = Math.round(avgDays * 0.1) // 10% buffer

    const suggestedDate = new Date()
    suggestedDate.setDate(suggestedDate.getDate() + Math.round(avgDays + bufferDays))

    return {
        suggestedDate,
        reasoning: `Basado en ${personHistory.length} ${personHistory.length === 1 ? 'pago previo' : 'pagos previos'}. ${person} suele pagar en ${Math.round(avgDays)} días.`
    }
}

/**
 * Get suggested amount based on previous debts with this person
 */
export function suggestAmount(
    person: string,
    historicalDebts: Debt[]
): { suggestedAmount: number | null, reasoning: string } {
    const personHistory = historicalDebts.filter(
        d => d.person.toLowerCase() === person.toLowerCase()
    )

    if (personHistory.length === 0) {
        return {
            suggestedAmount: null,
            reasoning: 'Sin historial previo'
        }
    }

    // Calculate average and most common amounts
    const amounts = personHistory.map(d => Number(d.amount))
    const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length

    // Find mode (most common amount)
    const frequency: Record<number, number> = {}
    amounts.forEach(amt => {
        frequency[amt] = (frequency[amt] || 0) + 1
    })

    const mode = Number(Object.entries(frequency).sort((a, b) => b[1] - a[1])[0]?.[0])

    if (mode && frequency[mode] > 1) {
        return {
            suggestedAmount: mode,
            reasoning: `${person} suele pedir S/. ${mode.toFixed(2)} (${frequency[mode]} veces)`
        }
    }

    return {
        suggestedAmount: Math.round(avgAmount),
        reasoning: `Promedio de préstamos a ${person}: S/. ${avgAmount.toFixed(2)}`
    }
}

/**
 * Determine if reminder should be sent
 */
export function shouldSendReminder(
    debt: Debt,
    personHistory: Debt[]
): { shouldSend: boolean, reasoning: string } {
    if (debt.status !== 'pending') {
        return { shouldSend: false, reasoning: 'Deuda ya pagada' }
    }

    if (!debt.due_date) {
        return { shouldSend: false, reasoning: 'Sin fecha de vencimiento' }
    }

    const dueDate = parseDateLocal(debt.due_date)
    const today = new Date()
    const daysUntilDue = Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

    // Already overdue
    if (daysUntilDue < 0) {
        return { shouldSend: true, reasoning: `Vencida hace ${Math.abs(daysUntilDue)} días` }
    }

    // Calculate person's payment pattern
    const paidDebts = personHistory.filter(d =>
        d.person.toLowerCase() === debt.person.toLowerCase() &&
        d.status === 'paid' &&
        d.paid_at &&
        d.due_date
    )

    if (paidDebts.length === 0) {
        // No history - send reminder 3 days before
        if (daysUntilDue <= 3) {
            return { shouldSend: true, reasoning: `Vence en ${daysUntilDue} días` }
        }
    } else {
        // Calculate average days before due date that person pays
        const daysBeforeDue = paidDebts.map(d => {
            const due = parseDateLocal(d.due_date!)
            const paid = new Date(d.paid_at!)
            return Math.floor((due.getTime() - paid.getTime()) / (1000 * 60 * 60 * 24))
        })

        const avgDaysBeforeDue = daysBeforeDue.reduce((a, b) => a + b, 0) / daysBeforeDue.length

        // Send reminder when we're at their typical payment time
        if (daysUntilDue <= avgDaysBeforeDue + 2) {
            return { shouldSend: true, reasoning: `${debt.person} suele pagar ${Math.round(avgDaysBeforeDue)} días antes` }
        }
    }

    return { shouldSend: false, reasoning: 'Aún tiene tiempo' }
}
