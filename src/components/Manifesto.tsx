/**
 * =====================================================
 * CONTROLAT - MANIFIESTO DE PRIVACIDAD
 * Filosofía técnica: 100% Local-First · Sin Nube · Sin APIs externas
 * Contenido informativo (Play Store compliant)
 * =====================================================
 */

import { Shield, Cpu, CloudOff } from 'lucide-react'

const PILLARS = [
    {
        icon: Cpu,
        title: 'Todo pasa en tu dispositivo',
        description: 'Todo el análisis se genera en tu teléfono o computadora. Tus datos se sincronizan de forma segura entre tus dispositivos, pero no los enviamos a nadie para analizarlos.',
    },
    {
        icon: CloudOff,
        title: 'No vendemos ni compartimos tus finanzas',
        description: 'Tus movimientos y categorías no se usan para entrenar inteligencia artificial ni se envían a empresas externas. Tu información es tuya.',
    },
    {
        icon: Shield,
        title: 'Insights sin depender de terceros',
        description: 'Los consejos y alertas se calculan dentro de la app. No dependemos de servicios de IA de pago ni de otros proveedores para darte recomendaciones.',
    },
] as const

interface ManifestoProps {
    variant?: 'compact' | 'full'
}

export function Manifesto({ variant = 'compact' }: ManifestoProps) {
    if (variant === 'compact') {
        return (
            <p className="text-xs text-slate-500 dark:text-slate-400">
                Privacidad y control de tus datos
            </p>
        )
    }

    return (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/50 bg-slate-50/50 dark:bg-slate-900/30 p-6 space-y-6">
            <div className="text-center">
                <h3 className="font-bold text-slate-900 dark:text-white text-base mb-1">
                    Privacidad y seguridad de tus datos
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                    Te contamos cómo cuidamos tu información
                </p>
            </div>
            <div className="grid gap-4">
                {PILLARS.map(({ icon: Icon, title, description }) => (
                    <div
                        key={title}
                        className="flex gap-3 p-3 rounded-xl bg-white dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50"
                    >
                        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <Icon size={20} className="text-slate-600 dark:text-slate-400" />
                        </div>
                        <div>
                            <h4 className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                                {title}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                {description}
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}
