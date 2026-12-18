// =====================================================
// Panel de Invitaciones Enviadas
// =====================================================

import { Mail, X, Clock } from 'lucide-react'
import { Card } from '../ui/Card'
import { useMyInvitations, useCancelInvitation } from '../../hooks/useJointAccount'
import { ROLE_LABELS } from '../../types/jointAccount'
import { Button } from '../ui/Button'

export function SentInvitations() {
    const { data: invitations, isLoading } = useMyInvitations()
    const cancelInvitation = useCancelInvitation()

    const pendingInvitations = invitations?.filter(inv => inv.status === 'pending') || []

    if (isLoading || pendingInvitations.length === 0) {
        return null
    }

    return (
        <Card className="overflow-hidden border-none shadow-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl relative group mt-6">
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 via-transparent to-orange-500/5" />

            <div className="p-6 relative z-10">
                <h3 className="font-bold text-zinc-900 dark:text-white mb-6 flex items-center gap-2">
                    <Mail size={18} className="text-amber-500" />
                    Invitaciones Enviadas
                </h3>

                <div className="space-y-3">
                    {pendingInvitations.map((invitation) => (
                        <div
                            key={invitation.id}
                            className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 hover:bg-amber-50 dark:hover:bg-amber-900/10 transition-colors"
                        >
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                                    <Clock size={20} />
                                </div>
                                <div className="min-w-0">
                                    <p className="font-bold text-sm text-zinc-900 dark:text-white truncate">
                                        {invitation.invitee_email}
                                    </p>
                                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                        Rol: {ROLE_LABELS[invitation.role]}
                                    </p>
                                </div>
                            </div>

                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => cancelInvitation.mutate(invitation.id)}
                                disabled={cancelInvitation.isPending}
                                className="text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl h-9 w-9 p-0"
                                title="Cancelar invitación"
                            >
                                <X size={16} />
                            </Button>
                        </div>
                    ))}
                </div>
            </div>
        </Card>
    )
}
