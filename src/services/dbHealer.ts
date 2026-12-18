import { supabase } from './supabase'
import { format } from 'date-fns'
import { accountMembersService } from './accountMembers'
import { logger } from '../utils/logger'

export const dbHealerService = {
    /**
     * Auto-heals transactions that were victims of the "Tomorrow Bug"
     * The bug caused transactions created late at night to be saved with the next day's date.
     * We identify them by checking if the transaction's saved `date` is GREATER THAN
     * the local date string of its exact `created_at` timestamp.
     */
    async healTimezoneBug(userId: string) {
        try {
            // Get family IDs to heal shared accounts as well
            const familyIds = await accountMembersService.getAccountFamilyIds(userId)

            // Fetch the last 200 transactions to check for corruption
            const { data, error } = await supabase
                .from('transactions')
                .select('id, date, created_at')
                .in('user_id', familyIds)
                .order('created_at', { ascending: false })
                .limit(200)

            if (error || !data) return

            const corruptedIds: { id: string, correctDate: string }[] = []

            for (const tx of data) {
                if (!tx.created_at || !tx.date) continue

                // 1. Get the exact Javascript Date relative to the user's LOCAL timezone
                const creationDateObj = new Date(tx.created_at)

                // 2. Format it to YYYY-MM-DD exactly exactly as it was on their phone at that moment
                const correctLocalDateStr = format(creationDateObj, 'yyyy-MM-dd')

                // 3. If the date saved in the DB is strictly IN THE FUTURE relative to when it was created..
                // It was 99% caused by the timezone bug! (Money transactions don't happen in the future)
                if (tx.date > correctLocalDateStr) {
                    corruptedIds.push({
                        id: tx.id,
                        correctDate: correctLocalDateStr
                    })
                }
            }

            // Skip transactions that already failed in this session (avoid infinite retry loop)
            const SESSION_KEY = 'healer_failed_ids'
            const failedIds: string[] = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '[]')
            const pendingFixes = corruptedIds.filter(c => !failedIds.includes(c.id))

            if (pendingFixes.length > 0) {
                logger.log(`[Auto-Healer] Encontradas ${pendingFixes.length} transacciones corruptas. Reparando silenciosamente...`)

                const newFailed: string[] = []
                await Promise.all(
                    pendingFixes.map(async (correction) => {
                        const { error } = await supabase
                            .from('transactions')
                            .update({ date: correction.correctDate })
                            .eq('id', correction.id)
                            .eq('user_id', userId) // Solo reparar transacciones propias (evita error RLS en compartidas)
                        if (error) newFailed.push(correction.id)
                    })
                )

                if (newFailed.length > 0) {
                    sessionStorage.setItem(SESSION_KEY, JSON.stringify([...failedIds, ...newFailed]))
                }

                logger.log(`[Auto-Healer] Reparación completada con éxito.`)
            }

        } catch (error) {
            console.error('[Auto-Healer] Error intentando sanar datos:', error)
        }
    },

    /**
     * Auto-heals accounts that were mistakenly marked with world = 'joint'
     * by legacy fusion routines. Personal accounts (is_shared != true) must
     * always have world = 'personal' so their owner badge is properly preserved.
     */
    async healAccountsWorld(userId: string) {
        try {
            await supabase
                .from('accounts')
                .update({ world: 'personal' })
                .eq('user_id', userId)
                .eq('world', 'joint')
                .or('is_shared.is.null,is_shared.eq.false')
        } catch (e) {
            console.error('[Auto-Healer] Error normalizing accounts world:', e)
        }
    },

    /**
     * Auto-heals subscriptions that were mistakenly marked with world = 'joint'
     * by legacy routines. Subscriptions must default to world = 'personal' so
     * that each partner's owner badge (e.g. 👤 Rodrigo, 👤 Melissa) is preserved.
     */
    async healSubscriptionsWorld(userId: string) {
        try {
            const familyIds = await accountMembersService.getAccountFamilyIds(userId)
            if (familyIds.length <= 1) {
                // Soltero / individual: ninguna suscripción debe ser joint
                await supabase
                    .from('subscriptions')
                    .update({ world: 'personal' })
                    .eq('user_id', userId)
                    .eq('world', 'joint')
            }
        } catch (e) {
            console.error('[Auto-Healer] Error normalizing subscriptions world:', e)
        }
    },

    /**
     * CAPA 1 AUTO-HEAL: Purga transacciones espejo duplicadas residuales creadas
     * por el antiguo trigger de separación de mundos.
     */
    async healDuplicateMirrorTransactions(userId: string) {
        try {
            await supabase
                .from('transactions')
                .delete()
                .eq('user_id', userId)
                .not('mirror_of', 'is', null)
        } catch (e) {
            console.error('[Auto-Healer] Error healing duplicate mirror transactions:', e)
        }
    }
}

