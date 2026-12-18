export function TransactionSkeleton() {
    return (
        <div className="space-y-4 animate-pulse px-4">
            {/* Date Header Skeleton */}
            <div className="h-4 bg-gray-200 dark:bg-slate-800 rounded w-24 mb-2" />

            {/* List Items */}
            {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 p-4 border border-gray-100 dark:border-slate-800 rounded-3xl bg-white dark:bg-slate-900">
                    <div className="h-12 w-12 rounded-2xl bg-gray-200 dark:bg-slate-800 flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gray-200 dark:bg-slate-800 rounded w-3/4" />
                        <div className="h-3 bg-gray-200 dark:bg-slate-800 rounded w-1/2" />
                    </div>
                    <div className="h-6 bg-gray-200 dark:bg-slate-800 rounded w-16" />
                </div>
            ))}
        </div>
    )
}
