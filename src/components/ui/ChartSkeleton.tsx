import { motion } from 'framer-motion'

interface ChartSkeletonProps {
    height?: number
    className?: string
}

export function ChartSkeleton({ height = 300, className = '' }: ChartSkeletonProps) {
    return (
        <div
            className={`w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 ${className}`}
            style={{ height }}
        >
            {/* Chart Title Skeleton */}
            <div className="flex items-center justify-between mb-6">
                <div className="h-5 w-32 bg-gradient-to-r from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-700 rounded-lg animate-pulse" />
                <div className="h-4 w-20 bg-gradient-to-r from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-700 rounded-lg animate-pulse" />
            </div>

            {/* Chart Area - Animated Bars/Lines */}
            <div className="relative flex items-end justify-between gap-2 h-48">
                {[...Array(8)].map((_, i) => {
                    const randomHeight = 40 + Math.random() * 60;
                    return (
                        <motion.div
                            key={i}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{
                                height: `${randomHeight}%`,
                                opacity: [0.3, 0.6, 0.3],
                            }}
                            transition={{
                                duration: 1.5,
                                delay: i * 0.1,
                                repeat: Infinity,
                                repeatType: 'reverse',
                                ease: 'easeInOut'
                            }}
                            className="flex-1 bg-gradient-to-t from-indigo-200 to-indigo-100 dark:from-indigo-900/40 dark:to-indigo-800/20 rounded-t-lg"
                        />
                    )
                })}
            </div>

            {/* X-Axis Labels Skeleton */}
            <div className="flex justify-between mt-3 px-1">
                {[...Array(6)].map((_, i) => (
                    <div
                        key={i}
                        className="h-2 w-8 bg-slate-200 dark:bg-slate-700 rounded animate-pulse"
                        style={{ animationDelay: `${i * 100}ms` }}
                    />
                ))}
            </div>

            {/* Loading Text */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                className="mt-4 text-center text-xs font-medium text-slate-400 dark:text-slate-600"
            >
                Cargando gráfica...
            </motion.div>
        </div>
    )
}
