// =====================================================
// CONTROLAT - SHARED HOOKS
// React hooks para funcionalidad de cuenta mancomunada
// =====================================================

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { accountMembersService } from '../services/accountMembers'
import { invitationsService } from '../services/invitations'
import type {
    AccountMember,
    CreateInvitationInput,
    AcceptInvitationInput,
    AccountRole
} from '../types/jointAccount'
import toast from 'react-hot-toast'

// =====================================================
// ACCOUNT MEMBERS HOOKS
// =====================================================

/**
 * Hook para obtener miembros de la cuenta actual
 */
export function useAccountMembers(accountOwnerId: string | undefined) {
    return useQuery({
        queryKey: ['account-members', accountOwnerId],
        queryFn: () => accountMembersService.getAccountMembers(accountOwnerId!),
        enabled: !!accountOwnerId,
        staleTime: 10 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })
}

/**
 * Hook para obtener cuentas donde soy miembro
 */
export function useMyMemberships(userId: string | undefined) {
    return useQuery({
        queryKey: ['my-memberships', userId],
        queryFn: () => accountMembersService.getMyMemberships(userId!),
        enabled: !!userId,
        staleTime: 10 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })
}

/**
 * Hook para verificar si soy miembro de una cuenta
 */
export function useIsMember(accountOwnerId: string | undefined, userId: string | undefined) {
    return useQuery({
        queryKey: ['is-member', accountOwnerId, userId],
        queryFn: () => accountMembersService.isMember(accountOwnerId!, userId!),
        enabled: !!accountOwnerId && !!userId,
        staleTime: 10 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })
}

/**
 * Hook para eliminar miembro
 */
export function useRemoveMember() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (memberId: string) => accountMembersService.removeMember(memberId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['account-members'] })
            toast.success('Miembro eliminado correctamente')
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Error al eliminar miembro')
        }
    })
}

/**
 * Hook para actualizar rol de miembro
 */
export function useUpdateMemberRole() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ memberId, role }: { memberId: string; role: AccountRole }) =>
            accountMembersService.updateMemberRole(memberId, role),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['account-members'] })
            toast.success('Rol actualizado correctamente')
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Error al actualizar rol')
        }
    })
}

// =====================================================
// INVITATIONS HOOKS
// =====================================================

/**
 * Hook para obtener invitaciones enviadas
 */
export function useMyInvitations() {
    return useQuery({
        queryKey: ['my-invitations'],
        queryFn: () => invitationsService.getMyInvitations(),
        staleTime: 10 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })
}

/**
 * Hook para obtener invitaciones recibidas
 */
export function useReceivedInvitations() {
    return useQuery({
        queryKey: ['received-invitations'],
        queryFn: () => invitationsService.getReceivedInvitations(),
        staleTime: 10 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })
}

/**
 * Hook para obtener invitación por token
 */
export function useInvitationByToken(token: string | undefined) {
    return useQuery({
        queryKey: ['invitation', token],
        queryFn: () => invitationsService.getInvitationByToken(token!),
        enabled: !!token,
        retry: false,
        refetchOnWindowFocus: false,
    })
}

/**
 * Hook para crear invitación
 */
export function useCreateInvitation() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (input: CreateInvitationInput) => invitationsService.createInvitation(input),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['my-invitations'] })
            toast.success('Invitación enviada correctamente')
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Error al enviar invitación')
        }
    })
}

/**
 * Hook para aceptar invitación
 */
export function useAcceptInvitation() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (input: AcceptInvitationInput) => invitationsService.acceptInvitation(input),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['received-invitations'] })
            queryClient.invalidateQueries({ queryKey: ['my-memberships'] })
            queryClient.invalidateQueries({ queryKey: ['account-members'] })
            toast.success('¡Bienvenido! Te has unido a la cuenta mancomunada')
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Error al aceptar invitación')
        }
    })
}

/**
 * Hook para rechazar invitación
 */
export function useRejectInvitation() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (token: string) => invitationsService.rejectInvitation(token),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['received-invitations'] })
            toast.success('Invitación rechazada')
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Error al rechazar invitación')
        }
    })
}

/**
 * Hook para cancelar invitación (por el que invitó)
 */
export function useCancelInvitation() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (invitationId: string) => invitationsService.cancelInvitation(invitationId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['my-invitations'] })
            toast.success('Invitación cancelada')
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Error al cancelar invitación')
        }
    })
}

// =====================================================
// UTILITY HOOKS
// =====================================================

/**
 * Hook para verificar permisos del usuario actual
 */
export function useCanPerformAction(
    accountOwnerId: string | undefined,
    userId: string | undefined,
    action: 'add' | 'edit' | 'delete' | 'invite'
) {
    const { data: members } = useAccountMembers(accountOwnerId)

    const myMembership = members?.find((m: AccountMember) => m.member_user_id === userId)

    if (!myMembership) return false

    const permissionKey = `can_${action}` as keyof typeof myMembership.permissions
    return myMembership.permissions[permissionKey]
}

/**
 * Hook para salir de una cuenta mancomunada (invitado se retira)
 */
export function useLeaveMembership() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (memberId: string) => accountMembersService.leaveMembership(memberId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['my-memberships'] })
            queryClient.invalidateQueries({ queryKey: ['account-members'] })
            toast.success('Has salido de la cuenta mancomunada')
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Error al salir de la cuenta')
        }
    })
}

/**
 * Hook para obtener rol actual del usuario
 */
export function useMyRole(accountOwnerId: string | undefined, userId: string | undefined) {
    const { data: members } = useAccountMembers(accountOwnerId)
    const myMembership = members?.find((m: AccountMember) => m.member_user_id === userId)
    return myMembership?.role
}

/**
 * IDs de usuario de la cuenta mancomunada (dueño + miembros), alineado con transacciones/cuentas.
 */
export function useAccountFamilyIds(currentUserId: string | undefined) {
    return useQuery({
        queryKey: ['account-family-ids', currentUserId],
        queryFn: () => accountMembersService.getAccountFamilyIds(currentUserId!),
        enabled: !!currentUserId,
        staleTime: 10 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })
}

/**
 * Hook para obtener perfiles completos (Avatar/Nonbre) de todos los miembros de la cuenta
 * Optimizado para Parejas (Max 2 usuarios)
 */
export function useAccountProfiles(currentUserId: string | undefined) {
    const { data: familyIds } = useAccountFamilyIds(currentUserId)

    return useQuery({
        queryKey: ['account-profiles', familyIds],
        queryFn: async () => {
            if (!familyIds || familyIds.length === 0) return []

            // Fetch profiles directly from supabase to get avatar_url and names
            const { data, error } = await supabase
                .from('profiles')
                .select('id, full_name, avatar_url, email, currency, savings_goal')
                .in('id', familyIds)

            if (error) throw error
            return data
        },
        enabled: !!familyIds && familyIds.length > 0,
        staleTime: 10 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })
}
