/**
 * Hook para consumir insights del Cerebro de Agentes
 * Integrado con React Query + Intelligent Caching (memoization)
 */

import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { useCurrency } from '../context/CurrencyContext'
import { useProfile } from '../context/ProfileContext'
import { runAgents } from '../services/agents'
import { transactionService } from '../services/transactions'
import { subscriptionService } from '../services/subscriptions'
import { goalService } from '../services/goals'
import { accountService } from '../services/accounts'
import { debtService } from '../services/debts'
import { useWorld } from '../context/WorldContext'
import { hasAgentAccess } from '../utils/tierConfig'
import type { AgentResult, AgentContext } from '../services/agents'

const CACHE_KEY_PREFIX = 'agent_insights_cache'
const CACHE_VERSION = 1

function buildCacheKey(userId: string, txCount: number, balanceHash: string, mode: 'personal' | 'joint'): string {
    return `${CACHE_KEY_PREFIX}_${userId}_${mode}_${txCount}_${balanceHash}_v${CACHE_VERSION}`
}

function getCache(userId: string, txCount: number, balanceHash: string, mode: 'personal' | 'joint'): AgentResult[] | null {
    try {
        const key = buildCacheKey(userId, txCount, balanceHash, mode)
        const raw = localStorage.getItem(key)
        if (!raw) return null
        const { results, meta } = JSON.parse(raw)
        if (meta.txCount !== txCount || meta.balanceHash !== balanceHash || meta.mode !== mode) return null
        return results
    } catch {
        return null
    }
}

const MAX_CACHE_ENTRIES_PER_USER = 5

function setCache(userId: string, txCount: number, balanceHash: string, mode: 'personal' | 'joint', results: AgentResult[]): void {
    try {
        const key = buildCacheKey(userId, txCount, balanceHash, mode)
        localStorage.setItem(key, JSON.stringify({
            results,
            meta: { txCount, balanceHash, mode, ts: Date.now() },
        }))
        // Limpiar entradas antiguas para evitar crecimiento ilimitado de localStorage
        const prefix = `${CACHE_KEY_PREFIX}_${userId}_`
        const keysToRemove: string[] = []
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i)
            if (k?.startsWith(prefix) && k !== key) keysToRemove.push(k)
        }
        if (keysToRemove.length > MAX_CACHE_ENTRIES_PER_USER) {
            const withTs = keysToRemove
                .map(k => {
                    try {
                        const raw = localStorage.getItem(k)
                        const meta = raw ? JSON.parse(raw)?.meta : {}
                        return { k, ts: meta.ts ?? 0 }
                    } catch {
                        return { k, ts: 0 }
                    }
                })
                .sort((a, b) => a.ts - b.ts)
            withTs.slice(0, withTs.length - MAX_CACHE_ENTRIES_PER_USER).forEach(({ k }) => localStorage.removeItem(k))
        }
    } catch {
        /* ignore */
    }
}

export function useAgentInsights() {
    const { user } = useAuth()
    const { currency, rates } = useCurrency()
    const { profile, isPremium } = useProfile()
    const { mode } = useWorld()

    const agentAccess = hasAgentAccess(profile ?? null) || isPremium

    return useQuery({
        queryKey: ['agent-insights', user?.id, currency, agentAccess, mode],
        queryFn: async (): Promise<{ results: AgentResult[]; context: AgentContext }> => {
            if (!user) throw new Error('No authenticated user')

            if (!agentAccess) return { results: [], context: null! }

            const [transactions, subscriptions, goals, accounts, debts] = await Promise.all([
                transactionService.getTransactions(500, undefined, mode),
                subscriptionService.getSubscriptions(mode),
                goalService.getGoals(mode),
                accountService.getAccounts(user.id, mode),
                debtService.getDebts(mode),
            ])

            const txCount = transactions.length
            const totalBalance = accounts.reduce((s, a) => {
                const b = Number(a.balance ?? 0)
                return s + (a.type === 'credit' ? -b : b)
            }, 0)
            const balanceHash = `${txCount}_${totalBalance.toFixed(2)}`

            const ctx: AgentContext = {
                userId: user.id,
                transactions,
                subscriptions,
                goals,
                accounts,
                debts: debts.map(d => ({
                    id: d.id,
                    total_amount: d.total_amount,
                    paid_amount: d.paid_amount,
                    due_date: d.due_date,
                    type: d.type,
                    status: d.status,
                    currency: d.currency,
                    exchange_rate: d.exchange_rate,
                })),
                profile: profile ?? null,
                currency,
                rates: rates as Record<string, number>,
                fetch: {
                    fetchTransactionsByAccount: (accountId: string, limit = 10000) =>
                        transactionService.getTransactionsByAccount(accountId, limit),
                },
                worldMode: mode,
                p: (singular: string, plural: string) => mode === 'joint' ? plural : singular,
            }

            const cached = getCache(user.id, txCount, balanceHash, mode)
            if (cached) return { results: cached, context: ctx }

            const results = await runAgents(ctx)
            setCache(user.id, txCount, balanceHash, mode, results)
            return { results, context: ctx }
        },
        enabled: !!user && !!currency && agentAccess,
        staleTime: 5 * 60 * 1000, // 5 min
    })
}
