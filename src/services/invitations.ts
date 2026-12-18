// =====================================================
// CONTROLAT - INVITATIONS SERVICE
// Servicio para gestionar invitaciones a cuentas compartidas
// =====================================================

import { supabase } from './supabase'
import type {
    Invitation,
    CreateInvitationInput,
    AcceptInvitationInput,
    InvitationStatus
} from '../types/jointAccount'
import { ROLE_PERMISSIONS, INVITATION_EXPIRY_DAYS } from '../types/jointAccount'
import { accountMembersService } from './accountMembers'
import { withRetry } from '../utils/supabaseRetry'
import { logger } from '../utils/logger'

export const invitationsService = {
    /**
     * Generar token seguro para invitación
     */
    generateToken(): string {
        // Generar token aleatorio seguro (UUID-like)
        return crypto.randomUUID()
    },

    /**
     * Crear invitación para nuevo miembro
     */
    async createInvitation(input: CreateInvitationInput): Promise<Invitation> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // Validar que el email no sea el mismo del usuario
            if (input.invitee_email.toLowerCase() === user.email?.toLowerCase()) {
                throw new Error('No puedes invitarte a ti mismo')
            }

            // Verificar si ya existe invitación pendiente
            const existing = await this.getPendingInvitation(
                user.id,
                input.invitee_email
            )
            if (existing) {
                throw new Error('Ya existe una invitación pendiente para este email')
            }

            // Límite Familiar: solo 2 usuarios (propietario + 1 miembro)
            const members = await accountMembersService.getAccountMembers(user.id)
            if (members && members.length >= 1) {
                throw new Error('Tu Cuenta Mancomunada ya tiene el máximo de 2 usuarios. No puedes invitar a más personas.')
            }

            // Generar token y fecha de expiración
            const token = this.generateToken()
            const expiresAt = new Date()
            expiresAt.setDate(expiresAt.getDate() + (input.expires_in_days || INVITATION_EXPIRY_DAYS))

            const data = await withRetry(async () => {
                const { data: d, error } = await supabase
                    .from('invitations')
                    .insert([{
                        inviter_id: user.id,
                        invitee_email: input.invitee_email.toLowerCase(),
                        token,
                        role: input.role,
                        expires_at: expiresAt.toISOString(),
                        status: 'pending' as InvitationStatus,
                        metadata: {
                            invited_at: new Date().toISOString()
                        }
                    }])
                    .select(`
                        *,
                        inviter_profile:profiles!inviter_id(
                            id,
                            email,
                            full_name,
                            avatar_url
                        )
                    `)
                    .single()
                if (error) throw error
                return d
            })

            // Log activity
            await accountMembersService.logActivity(
                user.id,
                user.id,
                'invited',
                'invitation',
                data.id,
                { invitee_email: input.invitee_email, role: input.role }
            )

            return data
        } catch (error) {
            console.error('Error creating invitation:', error)
            throw error
        }
    },

    /**
     * Obtener invitaciones pendientes enviadas por usuario
     */
    async getMyInvitations(): Promise<Invitation[]> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const { data, error } = await supabase
                .from('invitations')
                .select('*')
                .eq('inviter_id', user.id)
                .in('status', ['pending', 'accepted'])
                .order('created_at', { ascending: false })

            if (error) throw error
            return data || []
        } catch (error) {
            console.error('Error fetching my invitations:', error)
            throw error
        }
    },

    /**
     * Obtener invitaciones recibidas (para mi email)
     */
    async getReceivedInvitations(): Promise<Invitation[]> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user || !user.email) throw new Error('No authenticated user')

            const { data, error } = await supabase
                .from('invitations')
                .select(`
                    *,
                    inviter_profile:profiles!inviter_id(
                        id,
                        email,
                        full_name,
                        avatar_url
                    )
                `)
                .eq('invitee_email', user.email.toLowerCase())
                .eq('status', 'pending')
                .gt('expires_at', new Date().toISOString())
                .order('created_at', { ascending: false })

            if (error) throw error
            return data || []
        } catch (error) {
            console.error('Error fetching received invitations:', error)
            throw error
        }
    },

    /**
     * Obtener invitación por token
     */
    async getInvitationByToken(token: string): Promise<Invitation | null> {
        try {
            const { data, error } = await supabase
                .from('invitations')
                .select(`
                    *,
                    inviter_profile:profiles!inviter_id(
                        id,
                        email,
                        full_name,
                        avatar_url
                    )
                `)
                .eq('token', token)
                .single()

            if (error) {
                if (error.code === 'PGRST116') return null // No encontrado
                throw error
            }

            return data
        } catch (error) {
            console.error('Error fetching invitation by token:', error)
            return null
        }
    },

    /**
     * Verificar si existe invitación pendiente
     */
    async getPendingInvitation(
        inviterId: string,
        inviteeEmail: string
    ): Promise<Invitation | null> {
        try {
            const { data, error } = await supabase
                .from('invitations')
                .select('*')
                .eq('inviter_id', inviterId)
                .eq('invitee_email', inviteeEmail.toLowerCase())
                .eq('status', 'pending')
                .gt('expires_at', new Date().toISOString())
                .single()

            if (error) {
                if (error.code === 'PGRST116') return null
                throw error
            }

            return data
        } catch (error) {
            console.error('Error checking pending invitation:', error)
            return null
        }
    },

    /**
     * Aceptar invitación
     */
    async acceptInvitation(input: AcceptInvitationInput): Promise<void> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // Obtener invitación
            const invitation = await this.getInvitationByToken(input.token)
            if (!invitation) {
                throw new Error('Invitación no encontrada')
            }

            // Validar que el email coincida (Security Check First)
            if (invitation.invitee_email.toLowerCase() !== user.email?.toLowerCase()) {
                throw new Error('Esta invitación no es para tu email')
            }

            // Validar expiración (siempre)
            if (new Date(invitation.expires_at) < new Date()) {
                await this.expireInvitation(invitation.id)
                throw new Error('Esta invitación ha expirado')
            }

            let shouldAddMember = false

            // Lógica de Estados
            if (invitation.status === 'accepted') {
                // IDEMPOTENCY & RECOVERY
                const isMemberAlready = await accountMembersService.isMember(
                    invitation.inviter_id,
                    user.id
                )
                if (isMemberAlready) {
                    // Caso 1: Todo perfecto, ya es miembro. Éxito silencioso.
                    logger.log('Invitation idempotent success.')
                    return
                } else {
                    // Caso 2: INCONSISTENCIA. Está "aceptada" pero NO es miembro.
                    // Probablemente falló el paso de `addMember` anteriormente.
                    // Intentamos recuperar el proceso (Reintentar unirse).
                    logger.warn('Recovering membership for accepted invitation...')
                    shouldAddMember = true
                }
            } else if (invitation.status === 'pending') {
                // Caso Normal
                // Verificar doble check de membresía
                const isMember = await accountMembersService.isMember(
                    invitation.inviter_id,
                    user.id
                )
                if (isMember) {
                    // Ya es miembro, marcamos como aceptada y salimos
                    await supabase
                        .from('invitations')
                        .update({ status: 'accepted', accepted_at: new Date().toISOString() })
                        .eq('id', invitation.id)
                    return
                }

                // Actualizar estado a aceptado
                const { error: updateError } = await supabase
                    .from('invitations')
                    .update({
                        status: 'accepted' as InvitationStatus,
                        accepted_at: new Date().toISOString()
                    })
                    .eq('id', invitation.id)

                if (updateError) throw updateError
                shouldAddMember = true
            } else {
                // Cancelada, rechazada, expirada, etc.
                throw new Error('Esta invitación ya no está disponible')
            }

            // Ejecutar la unión al grupo si corresponde
            if (shouldAddMember) {
                await accountMembersService.addMember({
                    account_owner_id: invitation.inviter_id,
                    member_user_id: user.id,
                    role: invitation.role,
                    permissions: ROLE_PERMISSIONS[invitation.role],
                    invited_by: invitation.inviter_id
                })

                // Log activity
                await accountMembersService.logActivity(
                    invitation.inviter_id,
                    user.id,
                    'accepted',
                    'invitation',
                    invitation.id
                )
            }

        } catch (error) {
            console.error('Error accepting invitation:', error)
            throw error
        }
    },

    /**
     * Rechazar invitación
     */
    async rejectInvitation(token: string): Promise<void> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const invitation = await this.getInvitationByToken(token)
            if (!invitation) {
                throw new Error('Invitación no encontrada')
            }

            if (invitation.invitee_email.toLowerCase() !== user.email?.toLowerCase()) {
                throw new Error('Esta invitación no es para ti')
            }

            const { error } = await supabase
                .from('invitations')
                .update({
                    status: 'rejected' as InvitationStatus
                })
                .eq('id', invitation.id)

            if (error) throw error

            // Log activity
            await accountMembersService.logActivity(
                invitation.inviter_id,
                user.id,
                'rejected',
                'invitation',
                invitation.id
            )
        } catch (error) {
            console.error('Error rejecting invitation:', error)
            throw error
        }
    },

    /**
     * Cancelar invitación (por el que invitó)
     */
    async cancelInvitation(invitationId: string): Promise<void> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const { error } = await supabase
                .from('invitations')
                .update({
                    status: 'cancelled' as InvitationStatus
                })
                .eq('id', invitationId)
                .eq('inviter_id', user.id) // Solo el que invitó puede cancelar

            if (error) throw error

            // Log activity
            await accountMembersService.logActivity(
                user.id,
                user.id,
                'deleted',
                'invitation',
                invitationId
            )
        } catch (error) {
            console.error('Error cancelling invitation:', error)
            throw error
        }
    },

    /**
     * Marcar invitación como expirada (helper interno)
     */
    async expireInvitation(invitationId: string): Promise<void> {
        try {
            await supabase
                .from('invitations')
                .update({
                    status: 'expired' as InvitationStatus
                })
                .eq('id', invitationId)
        } catch (error) {
            console.error('Error expiring invitation:', error)
        }
    },

    /**
     * Generar URL de invitación
     */
    generateInvitationUrl(token: string): string {
        const baseUrl = window.location.origin
        return `${baseUrl}/invite/${token}`
    },

    /**
     * Validar email format
     */
    isValidEmail(email: string): boolean {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        return emailRegex.test(email)
    }
}
