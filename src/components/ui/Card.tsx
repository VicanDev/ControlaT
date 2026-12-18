import { cn } from '../../lib/utils'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> { }

export function Card({ className, ...props }: CardProps) {
    return (
        <div
            className={cn("bg-white/80 dark:bg-slate-900/60 backdrop-blur-2xl rounded-2xl border border-gray-200/50 dark:border-white/10 shadow-sm hover:shadow-md transition-all duration-300", className)}
            {...props}
        />
    )
}
