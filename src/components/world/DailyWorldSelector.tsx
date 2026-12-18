import { useState, useEffect } from 'react'
import { User, Users, Sparkles } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/utils'
import { useProfile } from '@/context/ProfileContext'
import { useAccountProfiles } from '@/hooks/useJointAccount'
import { useWorld } from '@/context/WorldContext'
import { todayLocal } from '@/utils/dateParser'

export function DailyWorldSelector() {
    const { profile } = useProfile()
    const { data: profiles, isLoading } = useAccountProfiles(profile?.id)
    const { mode, setMode } = useWorld()
    const [open, setOpen] = useState(false)

    useEffect(() => {
        // Solo para usuarios con modo mancomunado activo (2 o más perfiles)
        // Y NO mostrar si ya estamos en el mundo mancomunado para evitar redundancia
        if (isLoading || !profiles || profiles.length < 2 || mode === 'joint') return

        const today = todayLocal()
        const storageKey = `daily_world_prompt_${today}`
        
        // Si no se ha mostrado hoy, abrir el modal
        if (!localStorage.getItem(storageKey)) {
            setOpen(true)
            localStorage.setItem(storageKey, '1')
        }
    }, [profiles, isLoading, mode])

    if (!open) return null

    return (
        <Modal isOpen={open} onClose={() => setOpen(false)} title="¡Hola de nuevo! ✨">
            <div className="space-y-4 pt-2">
                <div className="text-center mb-6">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        ¿Qué espacio financiero deseas revisar hoy?
                    </p>
                </div>

                <div className="space-y-3">
                    <button
                        type="button"
                        onClick={() => {
                            setMode('personal')
                            setOpen(false)
                        }}
                        className={cn(
                            'w-full flex items-center gap-4 rounded-2xl border-2 p-5 text-left transition-all active:scale-95',
                            mode === 'personal'
                                ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 shadow-md'
                                : 'border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-primary-300'
                        )}
                    >
                        <div className="h-12 w-12 rounded-2xl bg-primary-600 text-white flex items-center justify-center shadow-lg">
                            <User size={24} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="text-lg font-black text-gray-900 dark:text-white leading-tight">Espacio Personal</div>
                            <div className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-0.5">Mis finanzas individuales</div>
                        </div>
                        {mode === 'personal' && <div className="text-[10px] font-black tracking-widest text-primary-600 dark:text-primary-400 uppercase bg-primary-100 dark:bg-primary-900 px-2 py-1 rounded-full">ACTIVO</div>}
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setMode('joint')
                            setOpen(false)
                        }}
                        className={cn(
                            'w-full flex items-center gap-4 rounded-2xl border-2 p-5 text-left transition-all active:scale-95',
                            mode === 'joint'
                                ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 shadow-md'
                                : 'border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-indigo-300'
                        )}
                    >
                        <div className="h-12 w-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg relative overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-br from-indigo-400 to-indigo-600 opacity-50" />
                            <Users size={24} className="relative z-10" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="text-lg font-black text-gray-900 dark:text-white leading-tight flex items-center gap-2">
                                Espacio Mancomunado <Sparkles size={14} className="text-indigo-500" />
                            </div>
                            <div className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-0.5">Finanzas compartidas</div>
                        </div>
                        {mode === 'joint' && <div className="text-[10px] font-black tracking-widest text-indigo-600 dark:text-indigo-400 uppercase bg-indigo-100 dark:bg-indigo-900 px-2 py-1 rounded-full">ACTIVO</div>}
                    </button>
                </div>
                <p className="text-center text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-4 uppercase tracking-widest">
                    Puedes cambiar de espacio en cualquier momento desde el menú superior.
                </p>
            </div>
        </Modal>
    )
}
