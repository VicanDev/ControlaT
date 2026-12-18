// =====================================================
// TRACKER GASTOS - SERVICIO DE CUENTAS COMPARTIDAS
// Service para gestionar cuentas bancarias mancomunadas
// =====================================================

import { supabase } from '../services/supabase'
import type {
    SharedAccount,
    CreateSharedAccountInput,
    ApiResponse
} from '../types/jointAccount'

export const sharedAccountsService = {
    /**
     * Crear una cuenta bancaria compartida
     * Solo disponible para usuarios con relación mancomunada activa
     */
    async createSharedAccount(input: CreateSharedAccountInput): Promise<ApiResponse<SharedAccount>> {
        try {
            // 1. Verificar que existe relación mancomunada
            const canCreate = await this.canCreateSharedAccount(input.co_owner_user_id)
            if (!canCreate) {
                return {
                    data: null,
                    error: 'Solo puedes crear cuentas compartidas con usuarios con quienes tienes relación mancomunada activa',
                    success: false
                }
            }

            // 2. Obtener el user_id actual
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                return {
                    data: null,
                    error: 'Usuario no autenticado',
                    success: false
                }
            }

            // 3. Crear la cuenta mancomunada
            const { data: account, error: accountError } = await supabase
                .from('accounts')
                .insert({
                    user_id: user.id,
                    name: input.account_name,
                    type: input.account_type,
                    balance: input.initial_balance,
                    initial_balance: input.initial_balance,
                    currency: input.currency,
                    is_shared: true
                })
                .select()
                .single()

            if (accountError) {
                console.error('Error creating shared account:', accountError)
                return {
                    data: null,
                    error: accountError.message,
                    success: false
                }
            }

            // 4. Agregar al creador como 'owner'
            const { error: ownerError } = await supabase
                .from('account_owners')
                .insert({
                    account_id: account.id,
                    user_id: user.id,
                    role: 'owner',
                    added_by: user.id,
                    status: 'active'
                })

            if (ownerError) {
                console.error('Error adding owner:', ownerError)
                // Rollback: eliminar la cuenta
                await supabase.from('accounts').delete().eq('id', account.id)
                return {
                    data: null,
                    error: 'Error al agregar propietario: ' + ownerError.message,
                    success: false
                }
            }

            // 5. Agregar al co-owner
            const { error: coOwnerError } = await supabase
                .from('account_owners')
                .insert({
                    account_id: account.id,
                    user_id: input.co_owner_user_id,
                    role: 'co-owner',
                    added_by: user.id,
                    status: 'active'
                })

            if (coOwnerError) {
                console.error('Error adding co-owner:', coOwnerError)
                // Rollback: eliminar la cuenta
                await supabase.from('accounts').delete().eq('id', account.id)
                return {
                    data: null,
                    error: 'Error al agregar co-propietario: ' + coOwnerError.message,
                    success: false
                }
            }

            // 6. Obtener la cuenta completa con los owners
            const fullAccount = await this.getSharedAccountById(account.id)

            return {
                data: fullAccount.data,
                error: null,
                success: true
            }

        } catch (error) {
            console.error('Error in createSharedAccount:', error)
            return {
                data: null,
                error: error instanceof Error ? error.message : 'Error desconocido',
                success: false
            }
        }
    },

    /**
     * Obtener todas las cuentas compartidas del usuario actual
     */
    async getUserSharedAccounts(): Promise<ApiResponse<SharedAccount[]>> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                return {
                    data: null,
                    error: 'Usuario no autenticado',
                    success: false
                }
            }

            // Obtener IDs de cuentas compartidas donde soy owner
            const { data: ownershipData, error: ownershipError } = await supabase
                .from('account_owners')
                .select('account_id')
                .eq('user_id', user.id)
                .eq('status', 'active')

            if (ownershipError) {
                console.error('Error fetching ownership:', ownershipError)
                return {
                    data: null,
                    error: ownershipError.message,
                    success: false
                }
            }

            if (!ownershipData || ownershipData.length === 0) {
                return {
                    data: [],
                    error: null,
                    success: true
                }
            }

            const accountIds = ownershipData.map((o: { account_id: string }) => o.account_id)

            // Obtener las cuentas
            const { data: accounts, error: accountsError } = await supabase
                .from('accounts')
                .select('*')
                .in('id', accountIds)
                .eq('is_shared', true)

            if (accountsError) {
                console.error('Error fetching accounts:', accountsError)
                return {
                    data: null,
                    error: accountsError.message,
                    success: false
                }
            }

            // Obtener los owners de cada cuenta
            const accountsWithOwners = await Promise.all(
                (accounts || []).map(async (account: any) => {
                    const { data: owners } = await supabase
                        .from('account_owners')
                        .select(`
                            *,
                            user_profile:profiles!account_owners_user_id_fkey (
                                id,
                                email,
                                full_name,
                                avatar_url
                            )
                        `)
                        .eq('account_id', account.id)
                        .eq('status', 'active')

                    return {
                        ...account,
                        owners: owners || []
                    } as SharedAccount
                })
            )

            return {
                data: accountsWithOwners,
                error: null,
                success: true
            }

        } catch (error) {
            console.error('Error in getUserSharedAccounts:', error)
            return {
                data: null,
                error: error instanceof Error ? error.message : 'Error desconocido',
                success: false
            }
        }
    },

    /**
     * Obtener una cuenta mancomunada específica por ID
     */
    async getSharedAccountById(accountId: string): Promise<ApiResponse<SharedAccount>> {
        try {
            const { data: account, error: accountError } = await supabase
                .from('accounts')
                .select('*')
                .eq('id', accountId)
                .eq('is_shared', true)
                .single()

            if (accountError) {
                return {
                    data: null,
                    error: accountError.message,
                    success: false
                }
            }

            // Obtener los owners
            const { data: owners } = await supabase
                .from('account_owners')
                .select(`
                    *,
                    user_profile:profiles!account_owners_user_id_fkey (
                        id,
                        email,
                        full_name,
                        avatar_url
                    )
                `)
                .eq('account_id', accountId)
                .eq('status', 'active')

            return {
                data: {
                    ...account,
                    owners: owners || []
                } as SharedAccount,
                error: null,
                success: true
            }

        } catch (error) {
            console.error('Error in getSharedAccountById:', error)
            return {
                data: null,
                error: error instanceof Error ? error.message : 'Error desconocido',
                success: false
            }
        }
    },

    /**
     * Verificar si el usuario puede crear cuenta mancomunada con otro usuario
     * Comprueba que existe relación mancomunada activa
     */
    async canCreateSharedAccount(withUserId: string): Promise<boolean> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return false

            // Verificar relación mancomunada activa
            const { data, error } = await supabase
                .from('account_members')
                .select('*')
                .or(`and(account_owner_id.eq.${user.id},member_user_id.eq.${withUserId}),and(account_owner_id.eq.${withUserId},member_user_id.eq.${user.id})`)
                .eq('status', 'active')
                .maybeSingle()

            if (error) {
                console.error('Error checking joint relationship:', error)
                return false
            }

            return !!data

        } catch (error) {
            console.error('Error in canCreateSharedAccount:', error)
            return false
        }
    },

    /**
     * Obtener lista de usuarios mancomunados disponibles para crear cuenta mancomunada
     */
    async getAvailableJointUsers(): Promise<ApiResponse<Array<{ id: string, email: string, full_name: string | null }>>> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                return {
                    data: null,
                    error: 'Usuario no autenticado',
                    success: false
                }
            }

            // Obtener relaciones mancomunadas activas
            const { data: members, error } = await supabase
                .from('account_members')
                .select(`
                    account_owner_id,
                    member_user_id,
                    member_profile:profiles!account_members_member_user_id_fkey (
                        id,
                        email,
                        full_name
                    ),
                    owner_profile:profiles!account_members_account_owner_id_fkey (
                        id,
                        email,
                        full_name
                    )
                `)
                .or(`account_owner_id.eq.${user.id},member_user_id.eq.${user.id}`)
                .eq('status', 'active')

            if (error) {
                console.error('Error fetching joint users:', error)
                return {
                    data: null,
                    error: error.message,
                    success: false
                }
            }

            // Extraer los usuarios (excluyendo al propio usuario)
            const jointUsers = (members || []).map((m: any) => {
                if (m.account_owner_id === user.id) {
                    return m.member_profile
                } else {
                    return m.owner_profile
                }
            }).filter(Boolean)

            return {
                data: jointUsers as Array<{ id: string, email: string, full_name: string | null }>,
                error: null,
                success: true
            }

        } catch (error) {
            console.error('Error in getAvailableJointUsers:', error)
            return {
                data: null,
                error: error instanceof Error ? error.message : 'Error desconocido',
                success: false
            }
        }
    },

    /**
     * Remover un propietario de una cuenta mancomunada
     * Solo el creador puede remover o uno puede auto-removerse
     */
    async removeOwner(accountId: string, userIdToRemove: string): Promise<ApiResponse<void>> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                return {
                    data: null,
                    error: 'Usuario no autenticado',
                    success: false
                }
            }

            // Actualizar status a 'removed'
            const { error } = await supabase
                .from('account_owners')
                .update({ status: 'removed' })
                .eq('account_id', accountId)
                .eq('user_id', userIdToRemove)

            if (error) {
                console.error('Error removing owner:', error)
                return {
                    data: null,
                    error: error.message,
                    success: false
                }
            }

            return {
                data: null,
                error: null,
                success: true
            }

        } catch (error) {
            console.error('Error in removeOwner:', error)
            return {
                data: null,
                error: error instanceof Error ? error.message : 'Error desconocido',
                success: false
            }
        }
    }
}
