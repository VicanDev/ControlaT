/**
 * =====================================================
 * CONTROLAT - AGENT TYPES
 * Tipos compartidos para el Cerebro de Agentes
 * Local-First | Heurístico | Calidad Total
 * =====================================================
 */

import type { Transaction, Subscription, Account } from '../../types'
import type { Profile } from '../../types'
import type { Goal } from '../../services/goals'
import type { CurrencyCode } from '../../context/CurrencyContext'

/** Severidad de una alerta o insight generado por un agente */
export type AgentSeverity = 'info' | 'success' | 'warning' | 'critical'

/** Resultado genérico de un agente */
export interface AgentResult<T = unknown> {
    agentId: string
    agentName: string
    severity: AgentSeverity
    title: string
    description: string
    /** Métrica numérica opcional (ej. monto, porcentaje) */
    metric?: string
    /** Cambio porcentual opcional */
    change?: number
    /** Datos estructurados para la UI */
    payload?: T
    /** Timestamp de generación */
    generatedAt: string
}

/** Función opcional para que agentes obtengan datos adicionales sin saturar memoria */
export interface AgentDataFetchers {
    fetchTransactionsByAccount: (accountId: string, limit?: number) => Promise<Transaction[]>
}

/** Contexto compartido para todos los agentes */
export interface AgentContext {
    userId: string
    transactions: Transaction[]
    subscriptions: Subscription[]
    goals: Goal[]
    accounts: Account[]
    debts?: Array<{ id: string; total_amount: number; paid_amount: number; due_date?: string | null; type: string; status?: string; currency: string; exchange_rate: number }>
    profile: Profile | null
    currency: CurrencyCode
    /** Tasas: 1 [CURRENCY] = X USD */
    rates: Record<string, number>
    /** Fetchers opcionales para datos bajo demanda (evita saturar memoria) */
    fetch?: AgentDataFetchers
    /** Mundo activo al momento del análisis */
    worldMode: 'personal' | 'joint'
    /** Función de ayuda para adaptar la redacción singular/plural según el mundo activo */
    p: (singular: string, plural: string) => string
}

/** Configuración de un agente */
export interface AgentConfig {
    id: string
    name: string
    /** Si false, no se ejecuta */
    enabled: boolean
    /** Orden de ejecución (menor = primero) */
    priority: number
}

/** Contrato que todo agente debe implementar */
export interface Agent {
    config: AgentConfig
    run(ctx: AgentContext): Promise<AgentResult[]>
}
