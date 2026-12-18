/**
 * TrustBar — Barra de confianza para landing y páginas públicas.
 * Refuerza seguridad, privacidad y origen sin saturar la UI.
 */

import { Link } from 'react-router-dom'
import { Shield, Lock, FileCheck } from 'lucide-react'

interface TrustBarProps {
    /** Si true, muestra en una sola línea compacta (para footer). */
    compact?: boolean
    className?: string
}

export function TrustBar({ compact, className = '' }: TrustBarProps) {
    if (compact) {
        return (
            <div className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 ${className}`}>
                <span className="flex items-center gap-1.5">
                    <Lock size={12} className="text-emerald-500" />
                    Datos cifrados
                </span>
                <span className="flex items-center gap-1.5">
                    <FileCheck size={12} className="text-emerald-500" />
                    Ley 29733 (Perú)
                </span>
                <span className="flex items-center gap-1.5">
                    <Shield size={12} className="text-emerald-500" />
                    No vendemos tus datos
                </span>
                <Link
                    to="/legal/politica-privacidad"
                    className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
                >
                    Política de Privacidad
                </Link>
            </div>
        )
    }

    // ── Full trust bar with visual badges ──────────────────────────────────
    const items = [
        {
            icon: '🔒',
            title: 'Cifrado AES-256',
            desc: 'Tus datos viajan y se almacenan completamente cifrados.',
        },
        {
            icon: '🚫',
            title: 'Sin publicidad',
            desc: 'Nunca vendemos ni compartimos tu información con nadie.',
        },
        {
            icon: '📤',
            title: 'Tus datos son tuyos',
            desc: 'Exporta o elimina toda tu información cuando quieras.',
        },
    ]

    return (
        <section className={`relative overflow-hidden ${className}`}>
            {/* Subtle top border */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/30 to-transparent" />

            <div className="bg-slate-50/80 dark:bg-slate-900/60 backdrop-blur-sm border-y border-slate-100 dark:border-white/5 py-5 px-6">
                <div className="max-w-7xl mx-auto">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8 justify-items-start">
                        {items.map((item) => (
                            <div
                                key={item.title}
                                className="flex items-center gap-3 group"
                            >
                                {/* Icon bubble */}
                                <div className="shrink-0 h-9 w-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-base shadow-sm group-hover:scale-110 transition-transform duration-200">
                                    {item.icon}
                                </div>
                                {/* Text */}
                                <div>
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-tight">
                                        {item.title}
                                    </p>
                                    <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-tight mt-0.5 hidden sm:block">
                                        {item.desc}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Subtle bottom border */}
            <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-500/20 to-transparent" />
        </section>
    )
}
