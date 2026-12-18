/**
 * =====================================================
 * CONTROLAT - useReferralCode
 * Genera y obtiene código de referido basado en user_id
 * MVP: solo lógica base
 * =====================================================
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'

const QUERY_KEY = ['referral-code']

/** Genera un código corto a partir del user_id (primeros 8 chars del UUID sin guiones) */
export function generateReferralCode(userId: string): string {
    const clean = userId.replace(/-/g, '').toLowerCase()
    return clean.slice(0, 8)
}

export function useReferralCode(userId: string | undefined) {
    const queryClient = useQueryClient()

    const { data: code, isLoading } = useQuery({
        queryKey: [...QUERY_KEY, userId],
        queryFn: async () => {
            if (!userId) return null
            const generated = generateReferralCode(userId)
            const { data } = await supabase
                .from('referrals')
                .select('code')
                .eq('referrer_id', userId)
                .limit(1)
                .maybeSingle()

            if (data?.code) return data.code
            return generated
        },
        enabled: !!userId,
    })

    const upsertMutation = useMutation({
        mutationFn: async () => {
            if (!userId) throw new Error('No user')
            const code = generateReferralCode(userId)
            await supabase.from('referrals').upsert(
                { referrer_id: userId, code },
                { onConflict: 'referrer_id' }
            )
            return code
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEY })
        },
    })

    return {
        code: code ?? (userId ? generateReferralCode(userId) : null),
        isLoading,
        ensureCode: upsertMutation.mutateAsync,
    }
}
