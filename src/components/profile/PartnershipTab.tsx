import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Users, UserPlus, Shield, Activity, HelpCircle, Crown, LogOut } from 'lucide-react'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { InfoBadge } from '../ui/InfoBadge'
import { 
    MembersList, 
    InviteMemberModal, 
    InvitationsPanel, 
    SentInvitations 
} from '../jointAccount'
import { 
    useMyMemberships, 
    useAccountMembers, 
    useMyInvitations,
    useAccountProfiles,
    useLeaveMembership,
    useRemoveMember
} from '../../hooks/useJointAccount'
import { usePlatform } from '../../context/PlatformContext'
import toast from 'react-hot-toast'

import { usePlan } from '../../hooks/usePlan'
import { Link } from 'react-router-dom'

interface PartnershipTabProps {
    profile: any
    isPremium?: boolean
}

export function PartnershipTab({ profile }: PartnershipTabProps) {
    const { hasJointAccount } = usePlan()
    const { data: myMemberships } = useMyMemberships(profile?.id)
    const { hidePremiumLockUi } = usePlatform()
    const [showInviteModal, setShowInviteModal] = useState(false)
    const [isDissolving, setIsDissolving] = useState(false)

    const leaveMembership = useLeaveMembership()
    const removeMember = useRemoveMember()

    // Determine if user is owner or member
    const isOwner = !myMemberships || myMemberships.length === 0
    const accountOwnerId = isOwner ? profile?.id : myMemberships?.[0]?.account_owner_id
    const myMembershipData = myMemberships?.[0]

    const { data: members } = useAccountMembers(accountOwnerId)
    const { data: sentInvitations } = useMyInvitations()

    const { data: teamProfiles } = useAccountProfiles(profile?.id)
    const ownerProfile = teamProfiles?.find(p => p.id === accountOwnerId) as any

    if (!hasJointAccount) {
        // En Play Store mode, no mostramos el muro de pago.
        if (hidePremiumLockUi) return null

        return (
            <div className="py-8">
                <Card className="p-8 text-center bg-gradient-to-br from-slate-900 to-slate-800 border-purple-500/20 shadow-2xl relative overflow-hidden group rounded-[2rem]">
                    <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay"></div>
                    <div className="relative z-10">
                        <div className="w-16 h-16 bg-purple-500/10 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-500">
                            <Crown className="text-purple-400 animate-pulse" size={32} />
                        </div>
                        <h2 className="text-2xl font-black text-white mb-3">Exclusivo de ControlaTodo 💎</h2>
                        <p className="text-slate-300 mb-6 max-w-md mx-auto text-sm">
                            La gestión de Cuentas Compartidas / Pareja es exclusiva del <strong>Plan ControlaTodo</strong>. Una sola suscripción cubre a ambos miembros sin ningún cobro adicional.
                        </p>
                        <Link to="/pricing">
                            <Button className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-8 py-3 rounded-xl shadow-lg shadow-purple-500/20">
                                Ver Plan ControlaTodo 💎
                            </Button>
                        </Link>
                    </div>
                </Card>
            </div>
        )
    }

    const isJointActive = (members?.length || 0) > 0 || (sentInvitations?.length || 0) > 0

    return (
        <motion.div 
            initial={{ opacity: 0, x: -20 }} 
            animate={{ opacity: 1, x: 0 }} 
            exit={{ opacity: 0, x: 20 }} 
            transition={{ duration: 0.2 }} 
            className="space-y-8"
        >
            {showInviteModal && <InviteMemberModal onClose={() => setShowInviteModal(false)} />}
            
            <InvitationsPanel />
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-2xl text-purple-600 dark:text-purple-400">
                        <Users size={24} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                            {isJointActive ? 'Nuestra Alianza' : 'Comienza tu Alianza'}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            {isJointActive ? 'Gestión de miembros y roles compartidos.' : 'Lleva las finanzas en pareja al siguiente nivel.'}
                        </p>
                    </div>
                </div>

                {isJointActive && isOwner && (
                    <Button
                        onClick={() => setShowInviteModal(true)}
                        className="bg-gradient-to-r from-primary-600 to-indigo-600 text-white font-bold px-5 py-2.5 rounded-xl shadow-lg shadow-primary-500/20 hover:shadow-xl transition-all border-0"
                    >
                        <UserPlus size={18} className="mr-2" />
                        Invitar
                    </Button>
                )}
            </div>

            {!isJointActive ? (
                <div className="bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-indigo-900/10 dark:to-purple-900/10 rounded-[2.5rem] p-8 md:p-12 text-center border border-indigo-100/50 dark:border-indigo-500/10 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-indigo-500/10 transition-colors" />
                    
                    <div className="relative z-10 space-y-6 max-w-lg mx-auto">
                        <div className="w-20 h-20 bg-white dark:bg-slate-800 rounded-3xl shadow-xl flex items-center justify-center mx-auto rotate-3 group-hover:rotate-0 transition-transform duration-500">
                            <UserPlus size={40} className="text-indigo-600 dark:text-indigo-400" />
                        </div>
                        
                        <div className="space-y-2">
                            <h4 className="text-2xl font-black text-slate-800 dark:text-white">¿Compartes gastos con alguien?</h4>
                            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                Vincula tu cuenta con tu pareja para gestionar metas conjuntas, listas de compras y presupuestos en tiempo real. ¡La unión hace la fuerza! 🚀
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                            <Button
                                onClick={() => setShowInviteModal(true)}
                                className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-black px-8 py-5 rounded-2xl shadow-xl shadow-indigo-600/20 transition-all border-0"
                            >
                                <UserPlus size={20} className="mr-2" />
                                Invitar a mi pareja
                            </Button>
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-8">
                            {[
                                { icon: Activity, text: "Sincronización Total" },
                                { icon: Shield, text: "Privacidad Controlada" },
                                { icon: Users, text: "Metas Comunes" },
                                { icon: Crown, text: "Premium Compartido" }
                            ].map((item, i) => (
                                <div key={i} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-indigo-600/60 dark:text-indigo-400/60 justify-center">
                                    <item.icon size={12} />
                                    {item.text}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-6">
                        <Card className="p-5 border-none shadow-xl bg-gray-50 dark:bg-slate-800/50">
                            <h4 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                                 <Activity size={14} className="text-blue-500" /> Resumen
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 shadow-sm">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">Moneda de Alianza</p>
                                    <p className="text-xl font-black text-gray-900 dark:text-white">
                                        {ownerProfile?.currency || 'USD'}
                                    </p>
                                </div>
                                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 shadow-sm">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">Meta Ahorro</p>
                                    <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                                        {ownerProfile?.currency || '$'} {ownerProfile?.savings_goal || 0}
                                    </p>
                                </div>
                                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 shadow-sm col-span-2 border border-blue-100 dark:border-blue-900/30">
                                    <div className="flex justify-between items-center">
                                        <div>
                                            <p className="text-[10px] font-bold text-gray-400 uppercase">Finance Captain</p>
                                            <p className="text-sm font-bold text-gray-900 dark:text-white">
                                                {ownerProfile?.full_name || 'Dueño Original'}
                                            </p>
                                        </div>
                                        <Crown size={16} className="text-amber-500" />
                                    </div>
                                </div>
                            </div>
                        </Card>

                        <InfoBadge
                            title="Acerca de las Alianzas"
                            description="Administra recursos financieros compartidos de forma colaborativa."
                            bulletPoints={[
                                "Límite actual: 2 miembros por alianza.",
                                "El invitado hereda tus beneficios Premium.",
                                "Roles: Co-dueño, Editor o Visualizador.",
                                "Sincronización en tiempo real."
                            ]}
                            icon={HelpCircle}
                            className="bg-white/50 dark:bg-slate-800/30 border-dashed"
                        />

                        {isOwner && <SentInvitations />}
                    </div>

                    <div className="space-y-6">
                        {accountOwnerId && profile?.id && (
                            <div className="bg-white dark:bg-slate-900/50 rounded-2xl border border-gray-100 dark:border-slate-800 p-1">
                                <MembersList
                                    accountOwnerId={accountOwnerId}
                                    currentUserId={profile.id}
                                    isOwner={isOwner}
                                />
                            </div>
                        )}

                        {/* DISSOLUTION AREA */}
                        {isJointActive && (
                            <div className="pt-4 border-t border-gray-100 dark:border-slate-800">
                                <p className="text-[10px] font-bold text-slate-400 uppercase mb-3">Zona de Riesgo</p>
                                <Button
                                    onClick={() => setIsDissolving(true)}
                                    variant="outline"
                                    className="w-full border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl py-4 text-xs font-bold transition-all"
                                >
                                    <LogOut size={14} className="mr-2" />
                                    {isOwner ? 'Disolver Alianza' : 'Salir de la Alianza'}
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* DISSOLUTION CONFIRMATION MODAL */}
            <AnimatePresence>
                {isDissolving && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[2rem] p-8 shadow-2xl border border-red-200 dark:border-red-900/30 text-center relative overflow-hidden"
                        >
                            <div className="absolute top-0 left-0 w-full h-1 bg-red-500 animate-pulse"></div>
                            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-2xl flex items-center justify-center mx-auto mb-6 text-red-600 dark:text-red-400">
                                <Shield size={32} />
                            </div>
                            
                            <h3 className="text-xl font-black text-slate-800 dark:text-white mb-4">
                                ¿Estás completamente seguro?
                            </h3>
                            
                            <div className="space-y-4 text-left mb-8">
                                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                    Al <span className="font-bold text-red-600">disolver su alianza</span>, ocurrirá lo siguiente:
                                </p>
                                <ul className="space-y-3">
                                    {[
                                        "Los gastos conjuntos se volverán de 'Solo Lectura'.",
                                        "Volverá a su mundo personal.",
                                        "Deberá elegir una nueva moneda para su futuro.",
                                        "Se perderá la sincronización en tiempo real."
                                    ].map((item, i) => (
                                        <li key={i} className="flex items-start gap-3 text-xs text-slate-500 dark:text-slate-400">
                                            <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 flex-shrink-0" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="flex flex-col gap-3">
                                <Button
                                    onClick={async () => {
                                        try {
                                            if (isOwner) {
                                                const member = members?.find(m => m.member_user_id !== profile.id);
                                                if (member) await removeMember.mutateAsync(member.id);
                                            } else {
                                                if (myMembershipData?.id) await leaveMembership.mutateAsync(myMembershipData.id);
                                            }
                                            setIsDissolving(false);
                                            toast.success('Alianza disuelta. Redirigiendo...');
                                            // Redirect to trigger re-onboarding/currency selection
                                            setTimeout(() => window.location.href = '/onboarding/currency-reset', 1500);
                                        } catch (e) {
                                            toast.error('Error al disolver la alianza');
                                        }
                                    }}
                                    className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl shadow-lg shadow-red-500/20 border-0"
                                    disabled={leaveMembership.isPending || removeMember.isPending}
                                >
                                    Confirmar Desvinculación
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setIsDissolving(false)}
                                    className="w-full border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 py-4 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                >
                                    Cancelar
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}
