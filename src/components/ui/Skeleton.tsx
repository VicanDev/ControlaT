// =====================================================
// Skeleton Loader Components
// Loading states mejorados para mejor UX
// =====================================================

export function SkeletonCard() {
    return (
        <div className="animate-pulse space-y-3 p-4 border border-zinc-200 dark:border-zinc-700 rounded-lg">
            <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-3/4"></div>
            <div className="h-3 bg-zinc-200 dark:bg-zinc-700 rounded"></div>
            <div className="h-3 bg-zinc-200 dark:bg-zinc-700 rounded w-5/6"></div>
        </div>
    )
}

export function SkeletonMemberCard() {
    return (
        <div className="animate-pulse flex items-center gap-3 p-3 border border-zinc-200 dark:border-zinc-700 rounded-lg">
            <div className="w-10 h-10 rounded-full bg-zinc-200 dark:bg-zinc-700"></div>
            <div className="flex-1 space-y-2">
                <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-1/3"></div>
                <div className="h-3 bg-zinc-200 dark:bg-zinc-700 rounded w-1/2"></div>
            </div>
        </div>
    )
}

export function SkeletonTable() {
    return (
        <div className="animate-pulse space-y-2">
            <div className="h-10 bg-zinc-200 dark:bg-zinc-700 rounded"></div>
            <div className="h-10 bg-zinc-200 dark:bg-zinc-700 rounded"></div>
            <div className="h-10 bg-zinc-200 dark:bg-zinc-700 rounded"></div>
        </div>
    )
}

export function SkeletonChart() {
    return (
        <div className="animate-pulse space-y-3 p-6 border border-zinc-200 dark:border-zinc-700 rounded-lg">
            <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-1/4"></div>
            <div className="h-48 bg-zinc-200 dark:bg-zinc-700 rounded"></div>
        </div>
    )
}

/** Skeleton para gráficos de Reportes (altura 350px) - contenido solo */
export function SkeletonReportsChart() {
    return (
        <div className="animate-pulse space-y-4">
            <div className="h-5 bg-slate-200 dark:bg-slate-700 rounded w-1/3"></div>
            <div className="h-[300px] bg-slate-200 dark:bg-slate-700 rounded-2xl"></div>
        </div>
    )
}

/** Skeleton para Top Categorías en Reportes - contenido solo */
export function SkeletonReportsCategories() {
    return (
        <div className="animate-pulse space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
                <div
                    key={i}
                    className="flex items-center justify-between p-3 bg-slate-100 dark:bg-slate-800/50 rounded-xl"
                >
                    <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-24"></div>
                    <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-16"></div>
                </div>
            ))}
        </div>
    )
}

export function SkeletonInsightCard() {
    return (
        <div className="animate-pulse space-y-3 p-6 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20">
            <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-zinc-300 dark:bg-zinc-600"></div>
                <div className="h-4 bg-zinc-300 dark:bg-zinc-600 rounded w-1/3"></div>
            </div>
            <div className="space-y-2">
                <div className="h-3 bg-zinc-300 dark:bg-zinc-600 rounded"></div>
                <div className="h-3 bg-zinc-300 dark:bg-zinc-600 rounded w-5/6"></div>
                <div className="h-3 bg-zinc-300 dark:bg-zinc-600 rounded w-4/6"></div>
            </div>
        </div>
    )
}

export function SkeletonStats() {
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse p-4 border border-zinc-200 dark:border-zinc-700 rounded-lg">
                    <div className="h-3 bg-zinc-200 dark:bg-zinc-700 rounded w-1/2 mb-3"></div>
                    <div className="h-8 bg-zinc-200 dark:bg-zinc-700 rounded w-2/3 mb-2"></div>
                    <div className="h-2 bg-zinc-200 dark:bg-zinc-700 rounded w-1/3"></div>
                </div>
            ))}
        </div>
    )
}

export function SkeletonList({ count = 3 }: { count?: number }) {
    return (
        <div className="space-y-2">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="animate-pulse h-12 bg-zinc-200 dark:bg-zinc-700 rounded"></div>
            ))}
        </div>
    )
}

/**
 * Skeleton for a transaction row (for Transactions page)
 */
export function SkeletonTransaction() {
    return (
        <div className="flex items-center gap-4 p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 animate-pulse">
            <div className="h-12 w-12 rounded-xl bg-slate-200 dark:bg-slate-700 flex-shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
                <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-3 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
            </div>
            <div className="text-right space-y-1">
                <div className="h-5 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-3 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
            </div>
        </div>
    )
}

/**
 * Skeleton para listas de compras (ShoppingList page)
 */
export function SkeletonShoppingLists() {
    return (
        <div className="space-y-12">
            <div className="space-y-6">
                <div className="h-6 w-48 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="animate-pulse p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700"
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-700" />
                                <div className="w-8 h-8 rounded bg-slate-200 dark:bg-slate-700" />
                            </div>
                            <div className="h-6 w-3/4 bg-slate-200 dark:bg-slate-700 rounded mb-2" />
                            <div className="h-4 w-1/2 bg-slate-200 dark:bg-slate-700 rounded mb-6" />
                            <div className="bg-slate-100 dark:bg-slate-800/50 rounded-2xl p-4 space-y-3">
                                <div className="flex justify-between">
                                    <div className="h-3 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                                    <div className="h-3 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
                                </div>
                                <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full" />
                                <div className="flex justify-between">
                                    <div className="h-3 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
                                    <div className="h-3 w-14 bg-slate-200 dark:bg-slate-700 rounded" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}

/**
 * Skeleton para ítems de lista (ShoppingMode - Modo Supermercado)
 */
export function SkeletonShoppingItems() {
    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700 rounded animate-pulse ml-2" />
                {[1, 2, 3].map((i) => (
                    <div
                        key={i}
                        className="animate-pulse p-4 rounded-3xl bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800"
                    >
                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700" />
                            <div className="flex-1 space-y-2">
                                <div className="h-4 w-2/3 bg-slate-200 dark:bg-slate-700 rounded" />
                                <div className="h-3 w-1/4 bg-slate-200 dark:bg-slate-700 rounded" />
                            </div>
                            <div className="flex gap-1">
                                <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700" />
                                <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700" />
                            </div>
                            <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700" />
                        </div>
                        <div className="flex gap-3 p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl">
                            <div className="flex-1 space-y-1">
                                <div className="h-3 w-14 bg-slate-200 dark:bg-slate-700 rounded" />
                                <div className="h-9 w-full bg-slate-200 dark:bg-slate-700 rounded-xl" />
                            </div>
                            <div className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700" />
                            <div className="flex-1 space-y-1">
                                <div className="h-3 w-10 bg-slate-200 dark:bg-slate-700 rounded" />
                                <div className="h-9 w-full bg-slate-200 dark:bg-slate-700 rounded-xl" />
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

/**
 * Skeleton para Calendario Financiero
 */
export function SkeletonCalendar() {
    return (
        <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6">
            <div className="flex justify-between items-center animate-pulse">
                <div className="h-8 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-10 w-64 bg-slate-200 dark:bg-slate-700 rounded-xl" />
            </div>
            <div className="bg-white/50 dark:bg-slate-900/50 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-700">
                    {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                        <div key={i} className="py-4 text-center">
                            <div className="h-3 w-8 bg-slate-200 dark:bg-slate-700 rounded mx-auto" />
                        </div>
                    ))}
                </div>
                <div className="grid grid-cols-7 gap-px">
                    {Array.from({ length: 35 }).map((_, i) => (
                        <div
                            key={i}
                            className="min-h-[80px] md:min-h-[100px] bg-slate-100 dark:bg-slate-800/50 animate-pulse"
                        />
                    ))}
                </div>
            </div>
        </div>
    )
}

/**
 * Skeleton para página de Configuración/Perfil
 */
export function SkeletonProfile() {
    return (
        <div className="space-y-8 max-w-4xl mx-auto px-4 py-8">
            <div className="animate-pulse">
                <div className="h-10 w-64 bg-slate-200 dark:bg-slate-700 rounded mb-2" />
                <div className="h-5 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-4 space-y-6">
                    <div className="p-8 rounded-[2rem] border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80">
                        <div className="w-32 h-32 rounded-3xl bg-slate-200 dark:bg-slate-700 mx-auto mb-6" />
                        <div className="h-5 w-24 bg-slate-200 dark:bg-slate-700 rounded mx-auto mb-2" />
                        <div className="h-6 w-40 bg-slate-200 dark:bg-slate-700 rounded mx-auto mb-4" />
                        <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded mx-auto mb-8" />
                        <div className="space-y-3">
                            <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded" />
                            <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded" />
                        </div>
                    </div>
                </div>
                <div className="lg:col-span-8">
                    <div className="p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80">
                        <div className="flex gap-2 mb-8">
                            <div className="h-10 flex-1 bg-slate-200 dark:bg-slate-700 rounded-lg" />
                            <div className="h-10 flex-1 bg-slate-200 dark:bg-slate-700 rounded-lg" />
                            <div className="h-10 flex-1 bg-slate-200 dark:bg-slate-700 rounded-lg" />
                        </div>
                        <div className="space-y-6">
                            <div className="h-12 bg-slate-200 dark:bg-slate-700 rounded-2xl" />
                            <div className="grid grid-cols-2 gap-6">
                                <div className="h-12 bg-slate-200 dark:bg-slate-700 rounded-2xl" />
                                <div className="h-12 bg-slate-200 dark:bg-slate-700 rounded-2xl" />
                            </div>
                            <div className="h-12 bg-slate-200 dark:bg-slate-700 rounded-2xl w-1/3" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

/**
 * Full skeleton for dashboard loading state
 */
export function SkeletonDashboard() {
    return (
        <div className="space-y-6 p-4 lg:p-6">
            {/* Header */}
            <div className="flex items-center justify-between animate-pulse">
                <div className="space-y-2">
                    <div className="h-6 w-40 bg-slate-200 dark:bg-slate-700 rounded" />
                    <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                </div>
                <div className="h-10 w-32 bg-slate-200 dark:bg-slate-700 rounded-xl" />
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
            </div>

            {/* Chart placeholder */}
            <SkeletonChart />

            {/* Recent transactions */}
            <div className="space-y-3">
                <div className="h-5 w-40 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                <SkeletonTransaction />
                <SkeletonTransaction />
                <SkeletonTransaction />
            </div>
        </div>
    )
}
