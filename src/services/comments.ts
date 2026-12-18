// =====================================================
// CONTROLAT - TRANSACTION COMMENTS SERVICE
// Servicio para comentarios en transacciones compartidas
// =====================================================

import { supabase } from './supabase'
import type { TransactionComment, CreateCommentInput } from '../types/jointAccount'

export const commentsService = {
    /**
     * Obtener comentarios de una transacción
     */
    async getComments(transactionId: string): Promise<TransactionComment[]> {
        try {
            const { data, error } = await supabase
                .from('transaction_comments')
                .select(`
                    *,
                    user_profile:profiles!user_id(
                        id,
                        email,
                        full_name,
                        avatar_url
                    )
                `)
                .eq('transaction_id', transactionId)
                .order('created_at', { ascending: true })

            if (error) throw error
            return data || []
        } catch (error) {
            console.error('Error fetching comments:', error)
            throw error
        }
    },

    /**
     * Crear comentario
     */
    async createComment(input: CreateCommentInput): Promise<TransactionComment> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const { data, error } = await supabase
                .from('transaction_comments')
                .insert([{
                    transaction_id: input.transaction_id,
                    user_id: user.id,
                    comment: input.comment
                }])
                .select(`
                    *,
                    user_profile:profiles!user_id(
                        id,
                        email,
                        full_name,
                        avatar_url
                    )
                `)
                .single()

            if (error) throw error
            return data
        } catch (error) {
            console.error('Error creating comment:', error)
            throw error
        }
    },

    /**
     * Editar comentario
     */
    async updateComment(
        commentId: string,
        newComment: string
    ): Promise<TransactionComment> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const { data, error } = await supabase
                .from('transaction_comments')
                .update({
                    comment: newComment,
                    edited_at: new Date().toISOString()
                })
                .eq('id', commentId)
                .eq('user_id', user.id) // Solo el autor puede editar
                .select(`
                    *,
                    user_profile:profiles!user_id(
                        id,
                        email,
                        full_name,
                        avatar_url
                    )
                `)
                .single()

            if (error) throw error
            return data
        } catch (error) {
            console.error('Error updating comment:', error)
            throw error
        }
    },

    /**
     * Eliminar comentario
     */
    async deleteComment(commentId: string): Promise<void> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const { error } = await supabase
                .from('transaction_comments')
                .delete()
                .eq('id', commentId)
                .eq('user_id', user.id) // Solo el autor puede eliminar

            if (error) throw error
        } catch (error) {
            console.error('Error deleting comment:', error)
            throw error
        }
    },

    /**
     * Subscribe to real-time comments for a transaction
     */
    subscribeToComments(
        transactionId: string,
        callback: (payload: any) => void
    ) {
        const instanceId = Math.random().toString(36).substring(2, 7)
        const channel = supabase
            .channel(`comments:${transactionId}_${instanceId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'transaction_comments',
                    filter: `transaction_id=eq.${transactionId}`
                },
                callback
            )
            .subscribe()

        return () => {
            try {
                supabase.removeChannel(channel)
            } catch {}
        }
    }
}
