// =====================================================
// Lista de Miembros de Cuentas Compartidas / Pareja
// =====================================================

import { Users, UserX, LogOut, MoreVertical, Crown, ShieldCheck } from 'lucide-react'
import { Card } from '../ui/Card'
import { useAccountMembers, useRemoveMember, useUpdateMemberRole, useLeaveMembership } from '../../hooks/useJointAccount'
import { ROLE_LABELS, type AccountRole } from '../../types/jointAccount'
import type { AccountMember } from '../../types/jointAccount'
import { Button } from '../ui/Button'
import { UnlinkConfirmModal } from '@/ui-next/components/UnlinkConfirmModal'
import { useState } from 'react'

interface OwnerProfile {
    id?: string
    full_name?: string | null
    email?: string | null
}

interface MembersListProps {
    accountOwnerId: string
    currentUserId: string
    isOwner: boolean
    ownerProfile?: OwnerProfile
}

export function MembersList({ accountOwnerId, currentUserId, isOwner, ownerProfile }: MembersListProps) {
    const { data: members, isLoading } = useAccountMembers(accountOwnerId)
    const removeMember = useRemoveMember()
    const updateMemberRole = useUpdateMemberRole()
    const leaveMembership = useLeaveMembership()

    const [unlinkModal, setUnlinkModal] = useState<{
        isOpen: boolean;
        memberId: string;
        memberName: string;
        isLeaving: boolean;
    }>({
        isOpen: false,
        memberId: '',
        memberName: '',
        isLeaving: false
    })

    const handleRemoveRequest = (memberId: string, memberName: string) => {
        setUnlinkModal({
            isOpen: true,
            memberId,
            memberName,
            isLeaving: false
        })
    }

    const handleLeaveRequest = (memberId: string) => {
        setUnlinkModal({
            isOpen: true,
            memberId,
            memberName: 'tu pareja',
            isLeaving: true
        })
    }

    const confirmUnlink = async () => {
        const { memberId, isLeaving } = unlinkModal
        if (isLeaving) {
            await leaveMembership.mutateAsync(memberId)
            window.location.href = '/' // Refresh/Redirect to clear state
        } else {
            await removeMember.mutateAsync(memberId)
        }
    }

    const handleRoleChange = async (memberId: string, role: AccountRole) => {
        await updateMemberRole.mutateAsync({ memberId, role })
    }

    if (isLoading) {
        return (
            <div className="space-y-4">
                {[1, 2].map(i => (
                    <div key={i} className="h-24 bg-zinc-100 dark:bg-slate-800/50 rounded-3xl animate-pulse" />
                ))}
            </div>
        )
    }

    // Find my membership ID if I'm a member
    const myMembership = members?.find(m => m.member_user_id === currentUserId)
    const totalCount = 1 + (members?.length || 0)

    const ownerDisplayName = ownerProfile?.full_name || ownerProfile?.email || 'Propietario'
    const ownerAvatarLetter = ownerDisplayName.charAt(0).toUpperCase()

    return (
        <Card className="p-0 overflow-hidden border-none shadow-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
            <div className="p-6 border-b border-zinc-100 dark:border-slate-800 flex justify-between items-center">
                <h3 className="font-bold text-xl text-zinc-900 dark:text-white flex items-center gap-2">
                    <Users size={20} className="text-blue-500" />
                    Equipo
                    <span className="bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 text-xs font-bold px-2 py-0.5 rounded-full">
                        {totalCount}/2
                    </span>
                </h3>

                {/* Leave Button for non-owners */}
                {!isOwner && myMembership && (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                        onClick={() => handleLeaveRequest(myMembership.id)}
                    >
                        <LogOut size={16} className="mr-2" />
                        Salir
                    </Button>
                )}
            </div>

            <div className="p-4 space-y-3">
                {/* 1. Tarjeta del Propietario (Siempre visible) */}
                <div className="group p-4 bg-amber-500/5 dark:bg-amber-950/20 rounded-2xl border border-amber-500/20 hover:border-amber-500/40 transition-all duration-300">
                    <div className="flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
                        <div className="flex items-center gap-4 min-w-0">
                            {/* Avatar */}
                            <div className="relative shrink-0">
                                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-amber-500/20">
                                    {ownerAvatarLetter}
                                </div>
                                <div className="absolute -bottom-1 -right-1 bg-amber-500 text-white rounded-full p-0.5 border-2 border-white dark:border-slate-900" title="Propietario">
                                    <Crown size={12} />
                                </div>
                            </div>

                            {/* Info */}
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                    <p className="font-bold text-base text-zinc-900 dark:text-white truncate">
                                        {ownerDisplayName}
                                    </p>
                                    {isOwner && (
                                        <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-full">
                                            Tú
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-zinc-400 font-medium mt-0.5 truncate">
                                    {ownerProfile?.email || 'Dueño de la Cuenta'}
                                </p>
                            </div>
                        </div>

                        {/* Role Badge */}
                        <div className="flex items-center gap-3 ml-auto sm:ml-0">
                            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 flex items-center gap-1.5 border border-amber-300 dark:border-amber-700">
                                <Crown size={12} />
                                Propietario
                            </span>
                        </div>
                    </div>
                </div>

                {/* 2. Tarjeta del Miembro / Co-dueño si existe */}
                {members && members.length > 0 ? (
                    members.map((member) => (
                        <MemberCard
                            key={member.id}
                            member={member}
                            isCurrentUser={member.member_user_id === currentUserId}
                            isOwner={isOwner}
                            onRemove={() => handleRemoveRequest(member.id, member.member_profile?.full_name || member.member_profile?.email || 'este miembro')}
                            onRoleChange={(role) => handleRoleChange(member.id, role)}
                        />
                    ))
                ) : (
                    /* 3. Slot disponible si no hay miembro */
                    <div className="p-6 text-center border-dashed border-2 border-zinc-200 dark:border-slate-800 rounded-2xl bg-zinc-50/50 dark:bg-slate-900/30">
                        <Users className="mx-auto mb-2 text-zinc-300 dark:text-slate-600" size={32} />
                        <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                            Cupo disponible (1/2)
                        </p>
                        <p className="text-xs text-zinc-400 mt-0.5 max-w-sm mx-auto">
                            Invita a tu pareja o co-dueño para sincronizar gastos, presupuestos y auditoría compartida.
                        </p>
                    </div>
                )}
            </div>

            <UnlinkConfirmModal
                isOpen={unlinkModal.isOpen}
                onClose={() => setUnlinkModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={confirmUnlink}
                memberName={unlinkModal.memberName}
                isLeaving={unlinkModal.isLeaving}
            />
        </Card>
    )
}

interface MemberCardProps {
    member: AccountMember
    isCurrentUser: boolean
    isOwner: boolean
    onRemove: () => void
    onRoleChange: (role: AccountRole) => void
}

function MemberCard({ member, isCurrentUser, isOwner, onRemove, onRoleChange }: MemberCardProps) {
    const profile = member.member_profile
    const displayName = profile?.full_name || profile?.email || 'Usuario'
    const avatarLetter = displayName.charAt(0).toUpperCase()

    // Available roles for dropdown (excluding owner)
    const availableRoles: AccountRole[] = ['co-owner', 'editor', 'viewer']

    return (
        <div className="group p-4 bg-zinc-50 dark:bg-slate-800/30 rounded-2xl border border-transparent hover:border-blue-500/20 hover:bg-white dark:hover:bg-slate-800/50 transition-all duration-300">
            <div className="flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-4 min-w-0">
                    {/* Avatar */}
                    <div className="relative shrink-0">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-blue-500/20">
                            {avatarLetter}
                        </div>
                        {member.role === 'co-owner' && (
                            <div className="absolute -bottom-1 -right-1 bg-purple-500 text-white rounded-full p-0.5 border-2 border-white dark:border-slate-900" title="Co-dueño">
                                <Crown size={12} />
                            </div>
                        )}
                        {member.role === 'editor' && (
                            <div className="absolute -bottom-1 -right-1 bg-blue-500 text-white rounded-full p-0.5 border-2 border-white dark:border-slate-900" title="Editor">
                                <ShieldCheck size={12} />
                            </div>
                        )}
                    </div>

                    {/* Info */}
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                            <p className="font-bold text-base text-zinc-900 dark:text-white truncate">
                                {displayName}
                            </p>
                            {isCurrentUser && (
                                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-full">
                                    Tú
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-zinc-400 font-medium mt-0.5 truncate">{profile?.email}</p>
                    </div>
                </div>

                {/* Actions & Role */}
                <div className="flex items-center gap-3 ml-auto sm:ml-0">
                    {/* Role Selector or Badge */}
                    {isOwner && !isCurrentUser ? (
                        <div className="relative group/role">
                            <select
                                value={member.role}
                                onChange={(e) => onRoleChange(e.target.value as AccountRole)}
                                className="appearance-none bg-zinc-100 dark:bg-slate-800 text-zinc-700 dark:text-zinc-300 text-xs font-bold px-3 py-1.5 pr-8 rounded-lg cursor-pointer hover:bg-zinc-200 dark:hover:bg-slate-700 transition-colors focus:ring-0 border-none outline-none"
                            >
                                {availableRoles.map((role) => (
                                    <option key={role} value={role}>
                                        {ROLE_LABELS[role]}
                                    </option>
                                ))}
                            </select>
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-400">
                                <MoreVertical size={12} />
                            </div>
                        </div>
                    ) : (
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider
                            ${member.role === 'co-owner' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' :
                                member.role === 'editor' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                                    'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'}
                        `}>
                            {ROLE_LABELS[member.role]}
                        </span>
                    )}

                    {/* Delete Action */}
                    {isOwner && !isCurrentUser && (
                        <button
                            onClick={onRemove}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
                            title="Eliminar miembro"
                        >
                            <UserX size={18} />
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
