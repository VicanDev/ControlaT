import { useState } from 'react'
import { User, Users } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/utils'
import { useProfile } from '@/context/ProfileContext'
import { useAccountProfiles } from '@/hooks/useJointAccount'
import { useWorld } from '@/context/WorldContext'
import { usePlatform } from '@/context/PlatformContext'

export function WorldSwitchButton() {
    const { profile } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { mode, setMode } = useWorld()
    const { isPremium } = useProfile()
    const { hidePremiumLockUi } = usePlatform()
    const [open, setOpen] = useState(false)

    const canSwitch = (profiles?.length || 0) > 1

    const isPwaFreeUser = hidePremiumLockUi && !isPremium

    // ✅ OCULTAR EN MODO ALIANZA o para usuarios PWA FREE:
    if (!canSwitch || mode === 'joint' || isPwaFreeUser) return null

    // El botón ahora solo se renderiza en Modo Personal
    const styles = {
        glassBg: 'bg-blue-600/10 dark:bg-blue-500/20',
        glassBorder: 'border-blue-500/40 dark:border-blue-400/30',
        text: 'text-blue-600 dark:text-blue-200',
        glow: 'shadow-[0_0_20px_-5px_rgba(59,130,246,0.5)] dark:shadow-[0_0_25px_-5px_rgba(59,130,246,0.4)]',
        iconBg: 'bg-blue-500/20 dark:bg-blue-500/40'
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={cn(
                    'group relative flex items-center justify-center rounded-full border transition-all duration-500 ease-out active:scale-90',
                    'h-[42px] w-[42px] backdrop-blur-xl',
                    styles.glassBg,
                    styles.glassBorder,
                    styles.text,
                    styles.glow
                )}
                title="Modo Personal"
                aria-label="Cambiar mundo"
            >
                <div className={cn(
                    "flex items-center justify-center rounded-full p-2 transition-all duration-500 group-hover:scale-110",
                    styles.iconBg
                )}>
                    <User size={18} className="stroke-[2.5px]" />
                </div>
                
                {/* Ring pulse effect for high visibility */}
                <span className={cn(
                    "absolute inset-0 rounded-full animate-ping opacity-20 duration-[3000ms]",
                    'bg-blue-400'
                )} />
            </button>

            <Modal isOpen={open} onClose={() => setOpen(false)} title="Elegir mundo">
                <div className="space-y-3">
                    <button
                        type="button"
                        onClick={() => {
                            setMode('personal')
                            setOpen(false)
                        }}
                        className={cn(
                            'w-full flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors',
                            'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                        )}
                    >
                        <div className="h-10 w-10 rounded-2xl bg-primary-600 text-white flex items-center justify-center shadow-sm">
                            <User size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="font-black text-gray-900 dark:text-white">Yo (Personal)</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">Solo tu información</div>
                        </div>
                        <div className="text-xs font-bold text-primary-700 dark:text-primary-300">ACTIVO</div>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setMode('joint')
                            setOpen(false)
                        }}
                        className={cn(
                            'w-full flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors',
                            'border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-slate-900/40'
                        )}
                    >
                        <div className="h-10 w-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                            <Users size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="font-black text-gray-900 dark:text-white">Mancomunado</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">Pareja, socios o amigo (2 miembros)</div>
                        </div>
                    </button>
                </div>
            </Modal>
        </>
    )
}

