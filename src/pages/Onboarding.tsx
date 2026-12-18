import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, Check, Sparkles, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useCurrency } from '../context/CurrencyContext'
import { accountService } from '../services/accounts'
import { transactionService } from '../services/transactions'
import { supabase } from '../services/supabase'
import { haptics } from '../utils/haptics'
import type { CurrencyCode } from '../types'
import { currencies } from '../data/currencies'
import { ANALYTICS_EVENTS } from '../constants/analyticsEvents'
import { cn } from '@/lib/utils'

/** Sugerencia de moneda por código de país (ISO 3166-1 alpha-2). */
const COUNTRY_TO_CURRENCY: Record<string, CurrencyCode> = {
    PE: 'PEN', MX: 'MXN', CO: 'COP', CL: 'CLP', AR: 'ARS', BR: 'BRL', BO: 'BOB',
    UY: 'UYU', PY: 'PYG', EC: 'USD', PA: 'USD', SV: 'USD', VE: 'VES', DO: 'DOP',
    CR: 'CRC', GT: 'GTQ', HN: 'HNL', NI: 'NIO', US: 'USD', CA: 'CAD', GB: 'GBP',
    ES: 'EUR',
}

function getSuggestedCurrencyByCountry(country: string | undefined): CurrencyCode | null {
    if (!country || country.length < 2) return null
    const code = country.toUpperCase().slice(0, 2)
    return COUNTRY_TO_CURRENCY[code] ?? null
}

interface OnboardingProps {
    variant?: 'default' | 'next'
}

export default function Onboarding({ variant = 'default' }: OnboardingProps) {
    const isNext = variant === 'next'
    const navigate = useNavigate()
    const { user } = useAuth()
    const { profile, refreshProfile } = useProfile()
    
    // Steps: 0 = Bienvenida, 1 = Objetivo, 2 = Primer Gasto + Moneda, 3 = Análisis, 4 = Pareja/Equipo
    const [step, setStep] = useState(0)
    const [isLoading, setIsLoading] = useState(false)
    const [userObjective, setUserObjective] = useState('Controlar mis gastos diarios')
    const [firstExpenseAmount, setFirstExpenseAmount] = useState('')
    const [firstExpenseDesc, setFirstExpenseDesc] = useState('Almuerzo')
    const [showCurrencyModal, setShowCurrencyModal] = useState(false)

    // Form Data
    const { setCurrency } = useCurrency()
    const hasExistingCurrency = Boolean(profile?.currency || (user?.user_metadata?.currency as string))
    const suggestedCurrency = getSuggestedCurrencyByCountry(profile?.country || (user?.user_metadata?.country as string))
    const [selectedCurrency, setSelectedCurrency] = useState<string>(
        profile?.currency || (user?.user_metadata?.currency as string) || suggestedCurrency || 'PEN'
    )

    // 🛡️ Redirect if already completed
    useEffect(() => {
        if (profile?.has_seen_onboarding || profile?.has_seen_tutorial) {
            navigate('/vista-general', { replace: true })
        } else if (user?.user_metadata?.registered_from === 'app') {
            navigate('/bienvenida?source=app', { replace: true })
        }
    }, [profile, user, navigate])

    // Smart auto-detect currency
    const hasAppliedSuggestion = useRef(false)
    useEffect(() => {
        if (!suggestedCurrency || hasAppliedSuggestion.current) return
        const hasStored = profile?.currency || (user?.user_metadata?.currency as string)
        if (!hasStored) {
            hasAppliedSuggestion.current = true
            setSelectedCurrency((prev) => (prev === 'PEN' || prev === suggestedCurrency ? suggestedCurrency : prev))
        }
    }, [suggestedCurrency, profile?.currency, user?.user_metadata?.currency])

    const activeCurrencyObj = currencies.find(c => c.code === selectedCurrency) || currencies[0]

    const handleNext = async () => {
        haptics.success()

        if (step === 0) {
            setStep(1)
        } else if (step === 1) {
            setStep(2)
        } else if (step === 2) {
            // Guardar moneda y crear primer gasto y cuenta
            setIsLoading(true)
            try {
                if (user) {
                    if (!hasExistingCurrency) {
                        await supabase
                            .from('profiles')
                            .update({ currency: selectedCurrency })
                            .eq('id', user.id)

                        setCurrency(selectedCurrency as CurrencyCode)
                    }

                    const existingAccounts = await accountService.getAccounts(user.id)
                    const expenseVal = parseFloat(firstExpenseAmount) || 0
                    let targetAccountId: string | undefined = existingAccounts?.[0]?.id

                    // Solo crear cuenta de Efectivo si el usuario no tiene ninguna cuenta registrada
                    if (!existingAccounts || existingAccounts.length === 0) {
                        const initialCash = expenseVal > 0 ? expenseVal * 2 : 100
                        const cashAcc = await accountService.createAccount({
                            user_id: user.id,
                            name: 'Efectivo',
                            type: 'cash',
                            currency: (hasExistingCurrency ? profile?.currency || selectedCurrency : selectedCurrency) as CurrencyCode,
                            initial_balance: initialCash,
                            balance: initialCash,
                            is_active: true,
                            color: '#10B981',
                            icon: '💵',
                            world: 'personal'
                        })
                        targetAccountId = cashAcc?.id
                    }

                    await transactionService.ensureDefaultCategories(user.id)

                    if (expenseVal > 0 && targetAccountId) {
                        await transactionService.addTransaction({
                            user_id: user.id,
                            account_id: targetAccountId,
                            amount: expenseVal,
                            description: firstExpenseDesc || 'Gasto inicial',
                            type: 'expense',
                            date: new Date().toISOString().split('T')[0],
                            world: 'personal',
                            currency: (hasExistingCurrency ? profile?.currency || selectedCurrency : selectedCurrency) as CurrencyCode,
                            category_id: null
                        })
                    }
                }
                setStep(3)
            } catch (err) {
                console.error('Error in step 2:', err)
                setStep(3)
            } finally {
                setIsLoading(false)
            }
        } else if (step === 3) {
            setStep(4)
        } else {
            finishOnboarding()
        }
    }

    const finishOnboarding = async (options?: { redirectTo?: string; state?: Record<string, unknown> }) => {
        setIsLoading(true)
        if (user) {
            const { analyticsService } = await import('../services/analytics')
            analyticsService.trackEvent(ANALYTICS_EVENTS.ONBOARDING_COMPLETE, {
                has_activation_first_run: !!(options?.state as { activationFirstRun?: boolean })?.activationFirstRun,
                redirect_to: options?.redirectTo ?? '/vista-general',
            })
            await supabase
                .from('profiles')
                .update({
                    has_seen_onboarding: true,
                    has_seen_tutorial: true
                })
                .eq('id', user.id)

            await refreshProfile()
            const to = options?.redirectTo ?? '/vista-general'
            navigate(to, { replace: true, state: options?.state })
        }
        setIsLoading(false)
    }

    const stepBarActive = isNext ? 'bg-primary-500' : 'bg-emerald-500'

    const objectives = [
        { title: 'Controlar mis gastos diarios', icon: '🎯' },
        { title: 'Organizar y pagar deudas', icon: '📉' },
        { title: 'Ahorrar para una meta', icon: '💰' },
    ]

    const quickChips = ['☕ Café', '🍔 Almuerzo', '🚕 Transporte', '🛒 Compras']

    const insightText = userObjective === 'Organizar y pagar deudas'
        ? '¡Gran primer paso! Hemos preparado tu panel para organizar tus gastos diarios y priorizar tus pagos sin estrés.'
        : userObjective === 'Ahorrar para una meta'
        ? '¡Primer paso completado! Hemos activado tu radar de ahorro inteligente para ayudarte a alcanzar tu objetivo mes a mes.'
        : '¡Excelente inicio! Al registrar tus gastos al momento, evitas fugas invisibles de dinero y aseguras tu presupuesto diario.'

    return (
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden font-outfit text-white">
            {/* Glowing background */}
            <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-emerald-500/15 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none" />

            {/* Stepper Progress */}
            {step > 0 && (
                <div className="absolute top-8 left-0 right-0 px-8 flex justify-center gap-2 z-10 w-full max-w-md mx-auto">
                    {[1, 2, 3, 4].map((s) => (
                        <div
                            key={s}
                            className={`h-1.5 rounded-full transition-all duration-500 flex-1 ${
                                step >= s ? stepBarActive : 'bg-white/10'
                            }`}
                        />
                    ))}
                </div>
            )}

            <div className="w-full max-w-md rounded-3xl overflow-hidden z-10 relative bg-slate-900/90 backdrop-blur-2xl shadow-2xl border border-white/10 p-6 sm:p-8">
                <AnimatePresence mode="wait">

                    {/* PASO 0: BIENVENIDA */}
                    {step === 0 && (
                        <motion.div
                            key="step0"
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -15 }}
                            className="text-center"
                        >
                            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-4 text-3xl shadow-inner border border-emerald-500/30">
                                🎉
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2">¡Te damos la bienvenida!</h2>
                            <p className="text-slate-400 text-sm mb-6">Hemos activado tus 14 días de prueba Pro gratuita.</p>

                            <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-2xl p-4 mb-6 text-left flex items-center gap-3">
                                <span className="text-2xl">🎁</span>
                                <div>
                                    <h4 className="text-emerald-300 font-bold text-sm">Prueba Premium Activa</h4>
                                    <p className="text-slate-300 text-xs">Acceso libre a IA, metas y cuentas en pareja.</p>
                                </div>
                            </div>

                            <div className="space-y-3 text-left text-sm text-slate-300 mb-8">
                                <div className="flex items-center gap-3">
                                    <span>📊</span>
                                    <span><strong>Control Total:</strong> Anota tus egresos diarios en segundos.</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span>👥</span>
                                    <span><strong>Cuentas en Pareja:</strong> Comparte y sincroniza gastos con 1 invitado.</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span>🤖</span>
                                    <span><strong>Asistente IA:</strong> Análisis automático y consejos de ahorro.</span>
                                </div>
                            </div>

                            <button
                                onClick={handleNext}
                                className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-base transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02]"
                            >
                                Comenzar Configuración 🚀
                            </button>
                        </motion.div>
                    )}

                    {/* PASO 1: OBJETIVO */}
                    {step === 1 && (
                        <motion.div
                            key="step1"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="text-center"
                        >
                            <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-4 text-2xl border border-emerald-500/30">
                                🎯
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2">¿Para qué usarás ControlaT?</h2>
                            <p className="text-slate-400 text-sm mb-6">Esto nos ayuda a personalizar tu panel y alertas.</p>

                            <div className="space-y-3 mb-8">
                                {objectives.map((obj) => {
                                    const isSelected = userObjective === obj.title
                                    return (
                                        <button
                                            key={obj.title}
                                            onClick={() => {
                                                setUserObjective(obj.title)
                                                haptics.tap()
                                            }}
                                            className={cn(
                                                'w-full p-4 rounded-2xl border-2 transition-all flex items-center justify-between text-left',
                                                isSelected
                                                    ? 'border-emerald-500 bg-emerald-950/40 text-white'
                                                    : 'border-white/5 bg-slate-900/60 text-slate-300 hover:border-white/20'
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className="text-2xl">{obj.icon}</span>
                                                <span className="font-medium text-sm sm:text-base">{obj.title}</span>
                                            </div>
                                            {isSelected && <Check size={18} className="text-emerald-400" />}
                                        </button>
                                    )
                                })}
                            </div>

                            <button
                                onClick={handleNext}
                                className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-base transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02]"
                            >
                                Continuar <ArrowRight className="inline ml-1 w-4 h-4" />
                            </button>
                        </motion.div>
                    )}

                    {/* PASO 2: PRIMER GASTO + MONEDA INTELIGENTE */}
                    {step === 2 && (
                        <motion.div
                            key="step2"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="text-center"
                        >
                            {/* Currency Pill */}
                            <button
                                type="button"
                                onClick={() => {
                                    if (!hasExistingCurrency) {
                                        haptics.tap()
                                        setShowCurrencyModal(true)
                                    }
                                }}
                                disabled={hasExistingCurrency}
                                className={cn(
                                    "inline-flex items-center gap-2.5 px-4 py-2 rounded-full border text-xs sm:text-sm mb-4 transition-all shadow-lg text-white",
                                    hasExistingCurrency
                                        ? "bg-slate-800/70 border-slate-700 cursor-default opacity-90"
                                        : "bg-slate-800 border-emerald-500/60 hover:scale-105 hover:bg-slate-700 cursor-pointer"
                                )}
                            >
                                <span className="text-slate-300 font-medium">Moneda:</span>
                                <span className="text-base">{activeCurrencyObj.flag}</span>
                                <span className="font-extrabold text-white">{activeCurrencyObj.code} ({activeCurrencyObj.symbol})</span>
                                {hasExistingCurrency ? (
                                    <span className="text-slate-400 font-semibold text-xs ml-1 bg-slate-700/60 px-2.5 py-0.5 rounded-full border border-slate-600/50">
                                        🔒 Fijada
                                    </span>
                                ) : (
                                    <span className="text-emerald-400 font-bold text-xs ml-1 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                                        ✏️ Cambiar
                                    </span>
                                )}
                            </button>

                            {hasExistingCurrency && (
                                <p className="text-xs text-slate-400 -mt-2 mb-4">
                                    🔒 Moneda base fijada ({activeCurrencyObj.code}). Puedes gestionar tus divisas desde Ajustes.
                                </p>
                            )}

                            <h2 className="text-2xl font-bold text-white mb-1">Tu primer registro en 5s ⚡</h2>
                            <p className="text-slate-400 text-sm mb-6">Anota un gasto de hoy para ver tu análisis en vivo.</p>

                            <div className="bg-slate-950/60 border border-white/10 rounded-2xl p-6 mb-4">
                                <div className="flex items-baseline justify-center gap-2 mb-4">
                                    <span className="text-3xl font-bold text-emerald-400">{activeCurrencyObj.symbol}</span>
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        placeholder="0.00"
                                        value={firstExpenseAmount}
                                        onChange={(e) => setFirstExpenseAmount(e.target.value)}
                                        className="text-4xl font-black bg-transparent border-none text-white placeholder-slate-700 focus:ring-0 text-center w-[160px] p-0"
                                        autoFocus
                                    />
                                </div>

                                <div className="flex flex-wrap justify-center gap-2">
                                    {quickChips.map((chip) => {
                                        const isSelected = firstExpenseDesc === chip
                                        return (
                                            <button
                                                key={chip}
                                                type="button"
                                                onClick={() => {
                                                    setFirstExpenseDesc(chip)
                                                    haptics.tap()
                                                }}
                                                className={cn(
                                                    'px-3 py-1.5 rounded-xl text-xs font-medium transition-all',
                                                    isSelected
                                                        ? 'bg-emerald-500 text-slate-950 font-bold'
                                                        : 'bg-slate-900 border border-white/10 text-slate-300 hover:bg-slate-800'
                                                )}
                                            >
                                                {chip}
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>

                            <button
                                onClick={handleNext}
                                disabled={isLoading}
                                className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-base transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02] disabled:opacity-50 mb-2"
                            >
                                {isLoading ? 'Configurando cuenta...' : 'Registrar y Analizar'}
                            </button>

                            <button
                                onClick={() => setStep(3)}
                                className="text-slate-400 hover:text-white text-xs font-medium py-2 transition-colors"
                            >
                                Omitir por ahora
                            </button>
                        </motion.div>
                    )}

                    {/* PASO 3: ANÁLISIS INSTANTÁNEO */}
                    {step === 3 && (
                        <motion.div
                            key="step3"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="text-center"
                        >
                            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-4 text-3xl border border-emerald-500/30">
                                📊
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2">¡Tu primer análisis está listo!</h2>

                            <div className="bg-slate-950/80 border border-emerald-500/30 rounded-2xl p-5 text-left mb-6">
                                <div className="flex items-center gap-2 mb-2">
                                    <Sparkles size={16} className="text-emerald-400" />
                                    <span className="text-emerald-400 font-bold text-xs uppercase tracking-wider">Diagnóstico Inteligente</span>
                                </div>
                                <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">{insightText}</p>
                            </div>

                            <div className="grid grid-cols-3 gap-2 mb-8 text-center text-xs">
                                <div className="bg-slate-950/40 border border-white/5 rounded-xl p-3">
                                    <span className="text-slate-500 block text-[10px]">Estado</span>
                                    <span className="text-emerald-300 font-bold">Al Día</span>
                                </div>
                                <div className="bg-slate-950/40 border border-white/5 rounded-xl p-3">
                                    <span className="text-slate-500 block text-[10px]">Plan</span>
                                    <span className="text-emerald-300 font-bold">30 Días Pro</span>
                                </div>
                                <div className="bg-slate-950/40 border border-white/5 rounded-xl p-3">
                                    <span className="text-slate-500 block text-[10px]">Moneda</span>
                                    <span className="text-emerald-300 font-bold">{activeCurrencyObj.code}</span>
                                </div>
                            </div>

                            <button
                                onClick={handleNext}
                                className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-base transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02]"
                            >
                                Continuar <ArrowRight className="inline ml-1 w-4 h-4" />
                            </button>
                        </motion.div>
                    )}

                    {/* PASO 4: FINANZAS EN PAREJA O EQUIPO */}
                    {step === 4 && (
                        <motion.div
                            key="step4"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="text-center"
                        >
                            <div className="w-16 h-16 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center mx-auto mb-4 text-3xl shadow-xl shadow-emerald-500/20">
                                👫
                            </div>

                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold mb-3">
                                <span>💎</span>
                                <span>Disponible en ControlaTodo</span>
                            </div>

                            <h2 className="text-2xl font-bold text-white mb-2">Finanzas en Pareja o Equipo</h2>
                            <p className="text-slate-400 text-xs sm:text-sm mb-6 leading-relaxed">
                                Con ControlaT puedes gestionar tus finanzas personales y, cuando lo necesites, activar el beneficio 2x1 para compartir presupuestos y gastos familiares en tiempo real con una sola suscripción.
                            </p>

                            <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-2xl p-4 mb-8 text-left space-y-2 text-xs">
                                <div className="text-emerald-300 font-bold">✨ Solo paga uno (Beneficio 2x1)</div>
                                <div className="text-slate-300">🔄 Gastos familiares sincronizados al instante</div>
                                <div className="text-slate-300">🔒 Cuentas personales 100% privadas y protegidas</div>
                            </div>

                            <button
                                onClick={() => finishOnboarding()}
                                disabled={isLoading}
                                className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-base transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02] flex items-center justify-center gap-2"
                            >
                                Ir a mi panel principal <ArrowRight className="inline ml-1 w-4 h-4" />
                            </button>
                        </motion.div>
                    )}

                </AnimatePresence>
            </div>

            {/* Currency Picker Modal */}
            {showCurrencyModal && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150">
                    <div className="bg-slate-900 border border-slate-700/80 shadow-2xl rounded-3xl max-w-md w-full p-6 max-h-[85vh] flex flex-col">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
                            <div>
                                <h3 className="text-lg font-bold text-white">Selecciona tu Moneda</h3>
                                <p className="text-xs text-slate-400 mt-0.5">Moneda principal para tus cuentas y reportes</p>
                            </div>
                            <button
                                onClick={() => setShowCurrencyModal(false)}
                                className="text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 p-2 rounded-xl transition-all cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="overflow-y-auto space-y-2 flex-1 pr-1 customize-scrollbar">
                            {currencies.map((c) => {
                                const isSelected = selectedCurrency === c.code
                                return (
                                    <button
                                        key={c.code}
                                        onClick={() => {
                                            setSelectedCurrency(c.code)
                                            setShowCurrencyModal(false)
                                            haptics.tap()
                                        }}
                                        className={cn(
                                            'w-full p-3.5 rounded-2xl flex items-center justify-between transition-all text-left border cursor-pointer',
                                            isSelected
                                                ? 'bg-emerald-500/20 border-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                                                : 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-700/70 hover:border-slate-600 text-white'
                                        )}
                                    >
                                        <div className="flex items-center gap-3.5">
                                            <span className="text-2xl drop-shadow-sm">{c.flag}</span>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-base text-white">{c.code}</span>
                                                    <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-500/20">{c.symbol}</span>
                                                </div>
                                                <span className={cn(
                                                    "text-xs block mt-0.5 font-medium",
                                                    isSelected ? "text-emerald-300" : "text-slate-300"
                                                )}>
                                                    {c.label}
                                                </span>
                                            </div>
                                        </div>
                                        {isSelected && (
                                            <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center text-slate-950 shadow-md">
                                                <Check size={16} className="stroke-[3]" />
                                            </div>
                                        )}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
