// =====================================================
// CONTROLAT - SPLIT TRANSACTIONS SERVICE
// Servicio para división de gastos entre miembros
// =====================================================

import { supabase } from './supabase'
import type { Transaction } from '../types'
import type { SplitType, SplitData } from '../types/jointAccount'

export interface SplitTransactionInput {
    transactionId: string
    splitType: SplitType
    splitData?: SplitData
    memberIds?: string[]
}

export const splitService = {
    /**
     * Dividir gasto automáticamente entre miembros
     */
    async splitTransaction(input: SplitTransactionInput): Promise<Transaction> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // Obtener transacción original
            const { data: transaction, error: fetchError } = await supabase
                .from('transactions')
                .select('*')
                .eq('id', input.transactionId)
                .single()

            if (fetchError || !transaction) {
                throw new Error('Transaction not found')
            }

            // Calcular split data
            const splitData = this.calculateSplit(
                Number(transaction.amount),
                input.splitType,
                input.memberIds || [],
                input.splitData
            )

            // Actualizar transacción
            const { data, error } = await supabase
                .from('transactions')
                .update({
                    split_type: input.splitType,
                    split_data: splitData,
                    shared_with: input.memberIds
                })
                .eq('id', input.transactionId)
                .select()
                .single()

            if (error) throw error
            return data
        } catch (error) {
            console.error('Error splitting transaction:', error)
            throw error
        }
    },

    /**
     * Calcular división de gasto
     */
    calculateSplit(
        amount: number,
        splitType: SplitType,
        memberIds: string[],
        customSplit?: SplitData
    ): SplitData {
        const splitData: SplitData = {}

        switch (splitType) {
            case 'equal':
                // División equitativa
                if (memberIds.length === 0) return {}
                const amountPerPerson = amount / memberIds.length
                memberIds.forEach(id => {
                    splitData[id] = Math.round(amountPerPerson * 100) / 100
                })
                break

            case 'custom':
                // División personalizada
                if (customSplit) {
                    return customSplit
                }
                break

            case 'full':
                // Una persona paga todo
                if (memberIds.length > 0) {
                    splitData[memberIds[0]] = amount
                }
                break

            case 'none':
            default:
                // Sin división
                break
        }

        return splitData
    },

    /**
     * Obtener balance entre miembros
     */
    async getMemberBalance(
        accountOwnerId: string,
        member1Id: string,
        member2Id: string
    ): Promise<number> {
        try {
            // Obtener todas las transacciones compartidas
            const { data: transactions, error } = await supabase
                .from('transactions')
                .select('*')
                .eq('user_id', accountOwnerId)
                .not('split_type', 'is', null)
                .not('split_data', 'is', null)

            if (error) throw error
            if (!transactions) return 0

            let balance = 0

            transactions.forEach((t: Transaction) => {
                const splitData = t.split_data as SplitData
                if (!splitData) return

                const member1Amount = splitData[member1Id] || 0
                const member2Amount = splitData[member2Id] || 0

                // Si member1 creó la transacción
                if (t.created_by_user_id === member1Id) {
                    // member2 debe a member1
                    balance += member2Amount
                }
                // Si member2 creó la transacción
                else if (t.created_by_user_id === member2Id) {
                    // member1 debe a member2
                    balance -= member1Amount
                }
            })

            return Math.round(balance * 100) / 100
        } catch (error) {
            console.error('Error calculating balance:', error)
            return 0
        }
    },

    /**
     * Obtener resumen de deudas para un miembro
     */
    async getDebtSummary(userId: string, accountOwnerId: string): Promise<{
        owes: Record<string, number>
        owedBy: Record<string, number>
        totalOwes: number
        totalOwedBy: number
    }> {
        try {
            const { data: transactions, error } = await supabase
                .from('transactions')
                .select('*')
                .eq('user_id', accountOwnerId)
                .not('split_type', 'is', null)
                .not('split_data', 'is', null)

            if (error) throw error
            if (!transactions) {
                return {
                    owes: {},
                    owedBy: {},
                    totalOwes: 0,
                    totalOwedBy: 0
                }
            }

            const owes: Record<string, number> = {}
            const owedBy: Record<string, number> = {}

            transactions.forEach((t: Transaction) => {
                const splitData = t.split_data as SplitData
                if (!splitData) return

                const creatorId = t.created_by_user_id
                if (!creatorId) return

                // Si yo creé la transacción, otros me deben
                if (creatorId === userId) {
                    Object.entries(splitData).forEach(([memberId, amount]) => {
                        if (memberId !== userId) {
                            owedBy[memberId] = (owedBy[memberId] || 0) + amount
                        }
                    })
                }
                // Si otro creó la transacción y yo estoy en split, yo debo
                else if (splitData[userId]) {
                    owes[creatorId] = (owes[creatorId] || 0) + splitData[userId]
                }
            })

            const totalOwes = Object.values(owes).reduce((sum, val) => sum + val, 0)
            const totalOwedBy = Object.values(owedBy).reduce((sum, val) => sum + val, 0)

            return {
                owes,
                owedBy,
                totalOwes: Math.round(totalOwes * 100) / 100,
                totalOwedBy: Math.round(totalOwedBy * 100) / 100
            }
        } catch (error) {
            console.error('Error getting debt summary:', error)
            return {
                owes: {},
                owedBy: {},
                totalOwes: 0,
                totalOwedBy: 0
            }
        }
    },

    /**
     * Validar que la suma de splits sea igual al monto total
     */
    validateSplit(amount: number, splitData: SplitData): boolean {
        const total = Object.values(splitData).reduce((sum: number, val: number) => sum + val, 0)
        const difference = Math.abs(amount - total)
        return difference < 0.01 // Tolerancia de 1 centavo
    },

    /**
     * Crear split suggestion para división equitativa
     */
    suggestEqualSplit(amount: number, memberIds: string[]): SplitData {
        return this.calculateSplit(amount, 'equal', memberIds)
    },

    /**
     * Crear split suggestion 50/50
     */
    suggest5050Split(amount: number, member1Id: string, member2Id: string): SplitData {
        const half = Math.round((amount / 2) * 100) / 100
        return {
            [member1Id]: half,
            [member2Id]: amount - half // Asegurar que sume exacto
        }
    }
}
