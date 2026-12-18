import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
    Activity,
    Users,
    ShieldCheck,
    History,
    Settings,
    Lock,
    Crown,
    X,
    Megaphone,
    Tags,
    TrendingUp,
    Newspaper,
    ChevronLeft
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface AdminSidebarProps {
    activeTab: string
    onChangeTab: (tab: any) => void
    isOpen?: boolean
    onClose?: () => void
}

export function AdminSidebar({ activeTab, onChangeTab, isOpen, onClose }: AdminSidebarProps) {
    const MENU_ITEMS = [
        { id: 'radar', label: 'Radar de Usuarios', icon: Users, color: 'text-blue-500' },
        { id: 'growth', label: 'Crecimiento (Funnel)', icon: TrendingUp, color: 'text-indigo-500' },
        { id: 'memberships', label: 'Gestión de Membresías', icon: Crown, color: 'text-indigo-500' },
        { id: 'blog', label: 'Gestión de Blog', icon: Newspaper, color: 'text-amber-500' },
        { id: 'analytics', label: 'Salud del Sistema', icon: Activity, color: 'text-emerald-500' },
        { id: 'broadcast', label: 'Difusión', icon: Megaphone, color: 'text-pink-500' },
        { id: 'categories', label: 'Categorías', icon: Tags, color: 'text-cyan-500' },
        { id: 'consents', label: 'Legal', icon: ShieldCheck, color: 'text-gray-500' },
        { id: 'logs', label: 'Bitácora de Eventos', icon: History, color: 'text-purple-500' },
        { id: 'maintenance', label: 'Mantenimiento', icon: Lock, color: 'text-amber-500' },
    ]

    return (
        <div className={cn(
            "fixed inset-y-0 left-0 z-50 w-64 h-full bg-white dark:bg-slate-900 border-r border-gray-100 dark:border-slate-800 flex flex-col p-6 transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 overflow-y-auto shrink-0 shadow-lg lg:shadow-none",
            isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        )}>
            {/* Logo Area */}
            <div className="mb-6 flex items-center justify-between px-2">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-gradient-to-br from-slate-900 to-slate-800 dark:from-white dark:to-slate-200 rounded-xl flex items-center justify-center text-white dark:text-slate-900 shadow-xl">
                        <ShieldCheck size={20} className="text-current" />
                    </div>
                    <div>
                        <h1 className="font-black text-gray-900 dark:text-white leading-none tracking-tight text-lg">ADMIN</h1>
                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-[0.2em] mt-1">ControlaT</p>
                    </div>
                </div>

                <button
                    onClick={onClose}
                    className="lg:hidden h-8 w-8 flex items-center justify-center rounded-lg bg-gray-50 dark:bg-slate-800 text-gray-400"
                >
                    <X size={18} />
                </button>
            </div>

            {/* Quick Exit Back to App */}
            <Link
                to="/vista-general"
                className="flex items-center justify-center gap-2 w-full py-2.5 px-3 mb-6 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 transition-all border border-slate-200/80 dark:border-slate-700 shadow-sm group"
            >
                <ChevronLeft size={16} className="text-slate-400 group-hover:-translate-x-1 transition-transform" />
                <span>Volver a la App</span>
            </Link>

            {/* Menu */}
            <div className="flex-1 space-y-2">
                <p className="text-[10px] font-black text-gray-400 dark:text-slate-600 uppercase tracking-widest px-4 mb-4">Navegación</p>
                {MENU_ITEMS.map((item) => {
                    const isActive = activeTab === item.id
                    return (
                        <button
                            key={item.id}
                            onClick={() => {
                                onChangeTab(item.id)
                                if (window.innerWidth < 1024) onClose?.()
                            }}
                            className={cn(
                                "w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-xs font-bold transition-all relative group",
                                isActive
                                    ? "bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-lg shadow-black/5"
                                    : "text-gray-500 dark:text-slate-500 hover:bg-white/50 dark:hover:bg-slate-800/50"
                            )}
                        >
                            <item.icon
                                size={18}
                                className={cn(
                                    "transition-colors",
                                    isActive ? item.color : "text-gray-400 group-hover:text-gray-600 dark:group-hover:text-slate-300"
                                )}
                            />
                            {item.label}
                            {isActive && (
                                <motion.div
                                    layoutId="activeSidebar"
                                    className="absolute left-0 w-1 h-8 rounded-r-full bg-gray-900 dark:bg-white"
                                />
                            )}
                        </button>
                    )
                })}
            </div>

            {/* User Profile / Logout */}
            <div className="mt-auto pt-6 border-t border-gray-100 dark:border-slate-800">
                <div className="flex items-center gap-3 px-2">
                    <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-500">
                        OP
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-gray-900 dark:text-white truncate">Operador</p>
                        <p className="text-[10px] text-gray-400 truncate">Sistemas</p>
                    </div>
                    <Settings ml-auto size={16} className="text-gray-400 hover:text-gray-600 cursor-pointer transition-colors" />
                </div>
            </div>
        </div>
    )
}
