import { useState, useMemo } from 'react'
import { TrendingUp, Lock } from 'lucide-react'
import { AreaChart, Area, Tooltip, ResponsiveContainer } from 'recharts'
import { useChartAnimationsDisabled } from '../../hooks/useDevicePerformance'
import { useCurrency } from '../../context/CurrencyContext'
import { PrivacyMask } from '../ui/PrivacyMask'
import { useProfile } from '../../context/ProfileContext'
import { Button } from '../ui/Button'
import { useNavigate } from 'react-router-dom'

export function FutureSimulator() {
    const { format: formatMoney } = useCurrency()
    const { isPremium } = useProfile()
    const noAnimations = useChartAnimationsDisabled()
    const navigate = useNavigate()
    const [monthlySavings, setMonthlySavings] = useState(200)
    const [years, setYears] = useState(5)

    const data = useMemo(() => {
        const result = []
        let currentBalance = 0
        const annualRate = 0.05 // 5% annual return (conservative market)

        for (let i = 0; i <= years; i++) {
            result.push({
                year: `Año ${i}`,
                amount: currentBalance,
                invested: monthlySavings * 12 * i
            })
            // Compound interest formula for next year
            currentBalance = (currentBalance + (monthlySavings * 12)) * (1 + annualRate)
        }
        return result
    }, [monthlySavings, years])

    const totalProjected = data[data.length - 1].amount

    if (!isPremium) {
        return (
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 rounded-3xl shadow-xl relative overflow-hidden h-[400px] flex flex-col items-center justify-center text-center">
                <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1611974765270-ca12586343fc?q=80&w=2000&auto=format&fit=crop')] opacity-10 bg-cover bg-center" />
                <div className="bg-slate-800/50 p-4 rounded-full mb-6 backdrop-blur-md border border-slate-700">
                    <Lock size={32} className="text-emerald-400" />
                </div>
                <h3 className="text-2xl font-bold mb-2">Simulador de Riqueza</h3>
                <p className="text-slate-400 mb-8 max-w-xs">Proyecta tu libertad financiera con interés compuesto. Exclusivo de Premium.</p>
                <Button
                    onClick={() => navigate('/premium')}
                    className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold"
                >
                    Desbloquear ahora
                </Button>
            </div>
        )
    }



    return (
        <div className="bg-gradient-to-br from-indigo-900 to-purple-900 text-white p-6 rounded-3xl shadow-xl overflow-hidden relative">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

            <div className="relative z-10">
                <div className="flex items-center gap-2 mb-6">
                    <div className="p-2 bg-white/10 rounded-lg backdrop-blur-sm">
                        <TrendingUp size={20} className="text-emerald-400" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold">Simulador de Futuro</h3>
                        <p className="text-indigo-200 text-xs">El poder del interés compuesto</p>
                    </div>
                </div>

                <div className="space-y-6 mb-8">
                    <div>
                        <div className="flex justify-between text-sm mb-2">
                            <span className="text-indigo-200">Ahorro Mensual</span>
                            <span className="font-bold">{formatMoney(monthlySavings)}</span>
                        </div>
                        <input
                            type="range"
                            min="50"
                            max="5000"
                            step="50"
                            value={monthlySavings}
                            onChange={(e) => setMonthlySavings(Number(e.target.value))}
                            className="w-full h-2 bg-indigo-950/50 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                        />
                    </div>

                    <div>
                        <div className="flex justify-between text-sm mb-2">
                            <span className="text-indigo-200">Proyección a</span>
                            <span className="font-bold">{years} Años</span>
                        </div>
                        <input
                            type="range"
                            min="1"
                            max="30"
                            step="1"
                            value={years}
                            onChange={(e) => setYears(Number(e.target.value))}
                            className="w-full h-2 bg-indigo-950/50 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                        />
                    </div>
                </div>

                <div className="text-center mb-6">
                    <p className="text-indigo-200 text-sm mb-1">En {years} años podrías tener:</p>
                    <div className="text-4xl font-bold text-emerald-400 tracking-tight">
                        <PrivacyMask>{formatMoney(totalProjected)}</PrivacyMask>
                    </div>
                </div>

                <div className="h-[100px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data}>
                            <defs>
                                <linearGradient id="colorProjected" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#34D399" stopOpacity={0.5} />
                                    <stop offset="95%" stopColor="#34D399" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <Tooltip
                                contentStyle={{ backgroundColor: '#1e1b4b', border: 'none', borderRadius: '8px', color: '#fff' }}
                                formatter={(value: any) => formatMoney(value)}
                                labelStyle={{ color: '#a5b4fc' }}
                            />
                            <Area
                                type="monotone"
                                dataKey="amount"
                                stroke="#34D399"
                                strokeWidth={2}
                                fill="url(#colorProjected)"
                                isAnimationActive={!noAnimations}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    )
}
