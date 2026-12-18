import { useState } from 'react'
import { useWorld } from '../../context/WorldContext'
import { UserCircle, ShieldCheck, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { useAuth } from '../../context/AuthContext'
import { useCurrency } from '../../context/CurrencyContext'
import { useUserCurrencies } from '../../hooks/useUserCurrencies'
import type { CreateEventDTO, Event } from '../../types/events'

interface EventFormProps {
    initialData?: Event
    onSubmit: (data: CreateEventDTO) => Promise<void>
    onCancel: () => void
}

export function EventForm({ initialData, onSubmit, onCancel }: EventFormProps) {
    const { user } = useAuth()
    const { currency: userCurrency } = useCurrency()
    const userCurrencies = useUserCurrencies(initialData?.currency)
    const [loading, setLoading] = useState(false)
    const [name, setName] = useState(initialData?.name || '')
    const [icon, setIcon] = useState(initialData?.icon || '📅')
    const [budget, setBudget] = useState(initialData?.budget?.toString() || '')
    const [currency, setCurrency] = useState(initialData?.currency || userCurrency)
    const [startDate, setStartDate] = useState(initialData?.start_date || '')
    const [endDate, setEndDate] = useState(initialData?.end_date || '')
    const { mode } = useWorld()
    const [world, setWorld] = useState<'personal' | 'joint'>(initialData?.world || (mode === 'joint' ? 'joint' : 'personal'))

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!user) return

        setLoading(true)
        try {
            await onSubmit({
                name,
                icon,
                budget: budget ? parseFloat(budget) : undefined,
                currency,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
                user_id: user.id,
                world: mode === 'joint' ? world : 'personal'
            })
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex gap-4">
                <div className="w-16">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Icono</label>
                    <input
                        type="text"
                        value={icon}
                        onChange={(e) => setIcon(e.target.value)}
                        className="w-full h-11 text-center text-2xl rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        maxLength={2}
                    />
                </div>
                <div className="flex-1">
                    <Input
                        label="Nombre del Evento"
                        placeholder="Ej: Remodelación Cocina"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                    <Input
                        label="Presupuesto Total (Opcional)"
                        type="number"
                        placeholder="0.00"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                    />
                </div>
                <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 block">Moneda</label>
                    <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value as any)}
                        className="w-full h-11 px-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all appearance-none"
                    >
                        {userCurrencies.map(opt => (
                            <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-900 text-gray-900 dark:text-white font-semibold">{opt.label}</option>
                        ))}
                    </select>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                    label="Fecha Inicio"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="text-center block w-full appearance-none min-h-[44px]"
                />
                <Input
                    label="Fecha Fin"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="text-center block w-full appearance-none min-h-[44px]"
                />
            </div>

            {/* Ownership Selector (Only in Joint Mode) */}
            {mode === 'joint' && (
                <div className="p-4 bg-gray-50 dark:bg-slate-900/50 rounded-2xl border border-gray-100 dark:border-white/5 space-y-3">
                    <label className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 ml-2 flex items-center gap-1.5">
                        <Users size={14} /> Ámbito (Personal vs COMPARTIDO)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => setWorld('personal')}
                            className={cn(
                                "flex items-center justify-center gap-2 p-3 rounded-xl border text-sm font-bold transition-all",
                                world === 'personal'
                                    ? "bg-white dark:bg-slate-800 border-blue-500 text-blue-600 shadow-sm"
                                    : "bg-transparent border-gray-200 dark:border-white/5 text-gray-500 hover:bg-gray-100"
                            )}
                        >
                            <UserCircle size={18} />
                            Personal
                        </button>
                        <button
                            type="button"
                            onClick={() => setWorld('joint')}
                            className={cn(
                                "flex items-center justify-center gap-2 p-3 rounded-xl border text-sm font-bold transition-all",
                                world === 'joint'
                                    ? "bg-white dark:bg-slate-800 border-indigo-500 text-indigo-600 shadow-sm"
                                    : "bg-transparent border-gray-200 dark:border-white/5 text-gray-500 hover:bg-gray-100"
                            )}
                        >
                            <ShieldCheck size={18} />
                            Compartido
                        </button>
                    </div>
                    <p className="text-[10px] text-gray-400 leading-relaxed italic px-1">
                        {world === 'personal' 
                           ? "Este proyecto será tuyo, pero tu pareja podrá verlo y colaborar con gastos." 
                           : "Este proyecto pertenecerá a ambos por igual en el mundo COMPARTIDO."}
                    </p>
                </div>
            )}

            <div className="flex gap-3 pt-4">
                <Button type="button" variant="ghost" onClick={onCancel} className="flex-1">
                    Cancelar
                </Button>
                <Button type="submit" isLoading={loading} className="flex-1 bg-blue-600 text-white">
                    {initialData ? 'Guardar Cambios' : 'Crear Evento'}
                </Button>
            </div>
        </form>
    )
}
