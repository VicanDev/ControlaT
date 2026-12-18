// =====================================================
// Panel de Invitaciones Recibidas
// =====================================================

import { Mail, Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from '../ui/Card'
import { isIOS } from '@/utils/device'
import { useReceivedInvitations, useAcceptInvitation, useRejectInvitation } from '../../hooks/useJointAccount'
import { ROLE_LABELS } from '../../types/jointAccount'

export function InvitationsPanel() {
    const { data: invitations, isLoading } = useReceivedInvitations()
    const acceptInvitation = useAcceptInvitation()
    const rejectInvitation = useRejectInvitation()

    if (isLoading || !invitations || invitations.length === 0) {
        return null
    }

    return (
        <Card className="overflow-hidden border-none shadow-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white relative group">
            <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay"></div>
            <div className="absolute top-0 right-0 p-4 opacity-10">
                <Mail size={80} />
            </div>

            <div className="p-6 relative z-10">
                <h3 className="font-bold text-white mb-4 flex items-center gap-2">
                    <Mail size={20} className={cn(!isIOS() && 'animate-bounce')} />
                    ¡Tienes invitaciones pendientes! ({invitations.length})
                </h3>

                <div className="space-y-3">
                    {invitations.map((invitation) => {
                        const inviterName = invitation.inviter_profile?.full_name ||
                            invitation.inviter_profile?.email ||
                            'Un usuario'

                        return (
                            <div
                                key={invitation.id}
                                className="flex items-center justify-between gap-4 p-4 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 hover:bg-white/20 transition-all"
                            >
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-bold text-white truncate">
                                        {inviterName}
                                    </p>
                                    <p className="text-xs text-blue-100/80">
                                        Te invita al equipo como <span className="font-bold text-white">
                                            {ROLE_LABELS[invitation.role]}
                                        </span>
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => acceptInvitation.mutate({ token: invitation.token })}
                                        disabled={acceptInvitation.isPending}
                                        className="h-10 px-4 rounded-xl bg-white text-blue-700 font-bold text-sm hover:scale-105 active:scale-95 transition-all shadow-lg flex items-center gap-2 disabled:opacity-50"
                                    >
                                        <Check size={16} />
                                        Aceptar
                                    </button>
                                    <button
                                        onClick={() => rejectInvitation.mutate(invitation.token)}
                                        disabled={rejectInvitation.isPending}
                                        className="h-10 w-10 flex items-center justify-center rounded-xl bg-red-500/20 text-white hover:bg-red-500/40 transition-all border border-white/10 disabled:opacity-50"
                                        title="Rechazar"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        </Card>
    )
}
