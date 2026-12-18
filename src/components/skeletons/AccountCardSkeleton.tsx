/**
 * Skeleton para tarjetas de cuenta (CreditCard)
 * Altura y proporciones alineadas con CreditCard (~180px min-height)
 */
export function AccountCardSkeleton() {
    return (
        <div className="animate-pulse rounded-[2.5rem] p-6 border border-gray-100 dark:border-white/5 bg-white dark:bg-slate-900 min-h-[180px] flex flex-col justify-between">
            <div className="space-y-4">
                <div className="flex justify-between items-start">
                    <div className="space-y-2">
                        <div className="h-3 w-20 bg-gray-200 dark:bg-slate-700 rounded" />
                        <div className="h-6 w-32 bg-gray-200 dark:bg-slate-700 rounded" />
                    </div>
                    <div className="h-12 w-12 rounded-2xl bg-gray-200 dark:bg-slate-700" />
                </div>
                <div className="flex items-center gap-3">
                    <div className="h-7 w-10 rounded-lg bg-gray-200 dark:bg-slate-700" />
                    <div className="h-2 w-6 bg-gray-200 dark:bg-slate-700 rounded" />
                </div>
            </div>
            <div className="pt-4 border-t border-gray-100 dark:border-slate-800 space-y-2">
                <div className="h-3 w-24 bg-gray-200 dark:bg-slate-700 rounded" />
                <div className="h-8 w-28 bg-gray-200 dark:bg-slate-700 rounded" />
            </div>
        </div>
    )
}
