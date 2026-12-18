import React, { useRef, useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Wallet, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import { StatsCard } from './StatsCard'
import { useCurrency } from '../../context/CurrencyContext'
import { useWorld } from '../../context/WorldContext'
import { cn } from '@/lib/utils'

interface AccountsCarouselProps {
    multicurrencyData: Record<string, {
        assets: number
        liabilities: number
        receivables: number
        net_worth: number
    }>
    accounts: any[]
    loading: boolean
}

export const AccountsCarousel = React.memo(function AccountsCarousel({ multicurrencyData, accounts, loading }: AccountsCarouselProps) {
    const navigate = useNavigate()
    const { toWorldPath } = useWorld()
    const { formatExplicit, currency: primaryCurrency } = useCurrency()
    const scrollContainerRef = useRef<HTMLDivElement>(null)
    const [activeIndex, setActiveIndex] = useState(0)

    const currenciesToShow = useMemo(() => {
        const entries = Object.entries(multicurrencyData)
            .filter(([_, data]) => data.net_worth !== 0 || Object.keys(multicurrencyData).length === 1)

        return entries.sort(([codeA], [codeB]) => {
            // 1. Primary Currency always first
            if (codeA === primaryCurrency) return -1
            if (codeB === primaryCurrency) return 1

            // 2. Sort others by creation date of their first account
            const firstAccountA = accounts
                .filter(a => a.currency === codeA)
                .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())[0]

            const firstAccountB = accounts
                .filter(a => a.currency === codeB)
                .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())[0]

            if (!firstAccountA) return 1
            if (!firstAccountB) return -1

            return new Date(firstAccountA.created_at).getTime() - new Date(firstAccountB.created_at).getTime()
        })
    }, [multicurrencyData, primaryCurrency, accounts])

    const itemsCount = currenciesToShow.length + 1 // +1 for the "Add New" card

    useEffect(() => {
        const handleScroll = () => {
            if (scrollContainerRef.current) {
                const scrollLeft = scrollContainerRef.current.scrollLeft
                const width = scrollContainerRef.current.offsetWidth
                const index = Math.round(scrollLeft / width)
                setActiveIndex(index)
            }
        }

        const container = scrollContainerRef.current
        if (container) {
            container.addEventListener('scroll', handleScroll)
            return () => container.removeEventListener('scroll', handleScroll)
        }
    }, [itemsCount])


    const scrollToIndex = (index: number) => {
        if (scrollContainerRef.current) {
            const width = scrollContainerRef.current.offsetWidth
            scrollContainerRef.current.scrollTo({
                left: index * width,
                behavior: 'smooth'
            })
        }
    }

    if (loading) {
        return (
            <div className="w-full h-[180px] rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse border border-slate-200 dark:border-slate-700 p-6" />
        )
    }

    // Si no hay cuentas reales en el mundo activo, mostrar solo la tarjeta de "Nueva Cuenta"
    if (accounts.length === 0) {
        return (
            <div
                className="min-w-full snap-center cursor-pointer group/add p-1"
                onClick={() => navigate(toWorldPath('/accounts'), { state: { openCreateModal: true } })}
            >
                <div className="h-[172px] w-full rounded-3xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-blue-500/50 hover:bg-blue-50/10 transition-all flex flex-col items-center justify-center gap-4">
                    <div className="h-14 w-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center group-hover/add:bg-blue-500 group-hover/add:text-white transition-all duration-300 shadow-sm">
                        <Plus size={28} />
                    </div>
                    <div className="text-center">
                        <p className="text-sm font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Nueva Cuenta</p>
                        <p className="text-xs opacity-50">Configurar banco o divisa</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="relative group/carousel w-full">
            {/* Navigation Arrows - Absolute inside */}
            <div className="absolute inset-y-0 left-2 z-20 hidden md:flex items-center pointer-events-none opacity-0 group-hover/carousel:opacity-100 transition-opacity duration-300">
                <button
                    onClick={() => scrollToIndex(activeIndex - 1)}
                    disabled={activeIndex === 0}
                    className={cn(
                        "h-10 w-10 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white pointer-events-auto transition-all hover:bg-white/30 active:scale-90",
                        activeIndex === 0 && "opacity-0 invisible"
                    )}
                >
                    <ChevronLeft size={24} />
                </button>
            </div>
            <div className="absolute inset-y-0 right-2 z-20 hidden md:flex items-center pointer-events-none opacity-0 group-hover/carousel:opacity-100 transition-opacity duration-300">
                <button
                    onClick={() => scrollToIndex(activeIndex + 1)}
                    disabled={activeIndex === itemsCount - 1}
                    className={cn(
                        "h-10 w-10 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white pointer-events-auto transition-all hover:bg-white/30 active:scale-90",
                        activeIndex === itemsCount - 1 && "opacity-0 invisible"
                    )}
                >
                    <ChevronRight size={24} />
                </button>
            </div>

            <div
                ref={scrollContainerRef}
                className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth w-full rounded-3xl"
            >
                {currenciesToShow.map(([code, data]: [string, any]) => (
                    <div
                        key={code}
                        className="min-w-full snap-center cursor-pointer relative"
                        onClick={() => navigate(toWorldPath('/accounts'))}
                    >
                        <StatsCard
                            title={`Patrimonio en ${code}`}
                            amount={data.net_worth}
                            currency={code}
                            icon={Wallet}
                            variant="default"
                            className="h-[180px] w-full"
                        />
                        {/* Detailed Labels inside the card area (positioned relative to card content) */}
                        <div className="absolute bottom-6 left-6 right-6 flex justify-between items-end pointer-events-none">
                            <div className="space-y-0.5">
                                <p className="text-[10px] font-bold text-white/50 uppercase tracking-widest">Activos - Pasivos</p>
                                <div className="flex gap-3 text-[11px] font-medium text-white/80">
                                    <span className="flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                        Activos: {formatExplicit(data.assets + (data.receivables || 0), code as any)}
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                                        Deudas: {formatExplicit(data.liabilities, code as any)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}

                {/* Add New Account Card */}
                <div
                    className="min-w-full snap-center cursor-pointer group/add p-1"
                    onClick={() => navigate(toWorldPath('/accounts'), { state: { openCreateModal: true } })}
                >
                    <div className="h-[172px] w-full rounded-3xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-blue-500/50 hover:bg-blue-50/10 transition-all flex flex-col items-center justify-center gap-4">
                        <div className="h-14 w-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center group-hover/add:bg-blue-500 group-hover/add:text-white transition-all duration-300 shadow-sm">
                            <Plus size={28} />
                        </div>
                        <div className="text-center">
                            <p className="text-sm font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Nueva Cuenta</p>
                            <p className="text-xs opacity-50">Configurar banco o divisa</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Pagination Dots */}
            <div className="flex justify-center gap-2 mt-3">
                {Array.from({ length: itemsCount }).map((_, i) => (
                    <button
                        key={i}
                        onClick={() => scrollToIndex(i)}
                        className={cn(
                            "h-1.5 transition-all duration-300 rounded-full",
                            activeIndex === i
                                ? "w-6 bg-blue-500"
                                : "w-1.5 bg-slate-300 dark:bg-slate-700"
                        )}
                    />
                ))}
            </div>
        </div>
    )
})
