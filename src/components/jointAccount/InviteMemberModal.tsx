// =====================================================
// Modal para Invitar Miembros
// =====================================================

import { useState } from 'react'
import { X, Mail, UserPlus, Copy, Check } from 'lucide-react'
import { Card } from '../ui/Card'
import { useCreateInvitation } from '../../hooks/useJointAccount'
import { usePlan } from '../../hooks/usePlan'
import { invitationsService } from '../../services/invitations'
import type { AccountRole } from '../../types/jointAccount'
import { ROLE_LABELS } from '../../types/jointAccount'
import toast from 'react-hot-toast'

interface InviteMemberModalProps {
    onClose: () => void
}


export function InviteMemberModal({ onClose }: InviteMemberModalProps) {
    const [email, setEmail] = useState('')
    const [role, setRole] = useState<AccountRole>('editor')
    const [invitationUrl, setInvitationUrl] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)

    const createInvitation = useCreateInvitation()
    const { hasJointAccount } = usePlan()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!hasJointAccount) {
            toast.error('Las Cuentas en Pareja son exclusivas del Plan ControlaTodo 💎')
            return
        }

        if (!invitationsService.isValidEmail(email)) {
            toast.error('Por favor ingresa un email válido')
            return
        }

        try {
            // TODO: Re-enable 2-user limit after fixing RLS policies
            // Temporarily disabled to fix invitation errors

            const invitation = await createInvitation.mutateAsync({
                invitee_email: email,
                role
            })

            const url = invitationsService.generateInvitationUrl(invitation.token)
            setInvitationUrl(url)
        } catch (error) {
            // Error ya manejado por el hook
        }
    }

    const handleCopyUrl = () => {
        if (invitationUrl) {
            navigator.clipboard.writeText(invitationUrl)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        }
    }

    const handleClose = () => {
        setEmail('')
        setRole('editor')
        setInvitationUrl(null)
        onClose()
    }

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <Card className="max-w-md w-full p-6">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                        <UserPlus size={24} />
                        Invitar Miembro
                    </h2>
                    <button
                        onClick={handleClose}
                        className="text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
                    >
                        <X size={24} />
                    </button>
                </div>

                {!invitationUrl ? (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Info Disclaimer */}
                        <div className="bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/50 rounded-xl p-3 text-sm text-purple-900 dark:text-purple-200 flex items-start gap-2.5">
                            <span className="text-base shrink-0 mt-0.5">💎</span>
                            <p className="leading-snug text-xs sm:text-sm">
                                <strong>1 Suscripción para ambos:</strong> Tu Plan ControlaTodo cubre a los dos miembros. Tu invitado se unirá a la cuenta compartida sin ningún pago adicional.
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                                Email del miembro
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="ejemplo@email.com"
                                    className="w-full pl-10 pr-4 py-3 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                                Rol
                            </label>
                            <select
                                value={role}
                                onChange={(e) => setRole(e.target.value as AccountRole)}
                                className="w-full px-4 py-3 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            >
                                <option value="co-owner">{ROLE_LABELS['co-owner']} - Acceso total</option>
                                <option value="editor">{ROLE_LABELS.editor} - Puede agregar y editar</option>
                                <option value="viewer">{ROLE_LABELS.viewer} - Solo ver</option>
                            </select>
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                {role === 'co-owner' && 'Puede agregar, editar, eliminar e invitar'}
                                {role === 'editor' && 'Puede agregar y editar, no puede eliminar'}
                                {role === 'viewer' && 'Solo puede ver datos, no puede modificar'}
                            </p>
                        </div>

                        <div className="flex gap-3 pt-4">
                            <button
                                type="button"
                                onClick={handleClose}
                                className="flex-1 px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-600 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={createInvitation.isPending}
                                className="flex-1 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {createInvitation.isPending ? 'Enviando...' : 'Enviar Invitación'}
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="space-y-4">
                        <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                            <p className="text-green-800 dark:text-green-200 text-sm">
                                ✅ Invitación creada exitosamente
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                                Link de invitación:
                            </label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={invitationUrl}
                                    readOnly
                                    className="flex-1 px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-sm"
                                />
                                <button
                                    onClick={handleCopyUrl}
                                    className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-2"
                                >
                                    {copied ? <Check size={18} /> : <Copy size={18} />}
                                    {copied ? 'Copiado' : 'Copiar'}
                                </button>
                            </div>
                            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                                Comparte este link con {email}. Expira en 7 días.
                            </p>
                        </div>

                        <button
                            onClick={handleClose}
                            className="w-full px-4 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        >
                            Cerrar
                        </button>
                    </div>
                )}
            </Card>
        </div>
    )
}
