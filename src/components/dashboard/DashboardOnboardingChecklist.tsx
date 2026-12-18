import { CheckCircle2, ChevronRight, Circle, Rocket, X } from 'lucide-react'

type ChecklistItem = {
    id: string
    title: string
    description: string
    done: boolean
    actionLabel: string
    onClick: () => void
}

interface DashboardOnboardingChecklistProps {
    items: ChecklistItem[]
    onDismiss?: () => void
}

export function DashboardOnboardingChecklist({ items, onDismiss }: DashboardOnboardingChecklistProps) {
    const completed = items.filter(item => item.done).length
    const total = items.length
    const progress = total === 0 ? 0 : Math.round((completed / total) * 100)

    if (total === 0 || completed === total) return null

    return (
        <section className="rounded-[2rem] border border-blue-200/60 dark:border-blue-900/40 bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/80 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/40 backdrop-blur-xl shadow-sm overflow-hidden relative">
            <div className="p-6 sm:p-7 border-b border-blue-100/70 dark:border-slate-800/80">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/20 flex-shrink-0">
                            <Rocket size={22} />
                        </div>
                        <div>
                            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                                Primeros pasos
                            </p>
                            <h2 className="mt-1 text-xl font-black text-slate-900 dark:text-white tracking-tight">
                                Configura tu centro financiero
                            </h2>
                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                                Completa estas acciones para que la Vista General deje de verse vacía y empiece a darte análisis realmente útiles.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex flex-col items-end text-right">
                            <span className="text-2xl font-black text-slate-900 dark:text-white">{completed}/{total}</span>
                            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                completado
                            </span>
                        </div>
                        {onDismiss && (
                            <button
                                type="button"
                                onClick={onDismiss}
                                title="Ocultar primeros pasos"
                                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={18} />
                            </button>
                        )}
                    </div>
                </div>

                <div className="mt-5">
                    <div className="h-2 rounded-full bg-white/80 dark:bg-slate-800 overflow-hidden">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500 transition-all duration-500"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        {progress}% listo. Cuando termines, el dashboard se enfocará en insights, no en configuración.
                    </p>
                </div>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-3">
                {items.map((item) => (
                    <div
                        key={item.id}
                        className={`rounded-2xl border transition-all ${item.done
                            ? 'border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/80 dark:bg-emerald-950/20'
                            : 'border-white/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 hover:border-blue-200 dark:hover:border-blue-800'
                            }`}
                    >
                        <div className="p-4 flex items-start gap-3">
                            <div className="pt-0.5 flex-shrink-0">
                                {item.done ? (
                                    <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                    <Circle size={20} className="text-slate-300 dark:text-slate-600" />
                                )}
                            </div>

                            <div className="min-w-0 flex-1">
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                    {item.title}
                                </h3>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                    {item.description}
                                </p>

                                {item.done ? (
                                    <p className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                        Completado
                                    </p>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={item.onClick}
                                        className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:opacity-80 transition-opacity"
                                    >
                                        {item.actionLabel}
                                        <ChevronRight size={15} />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    )
}
