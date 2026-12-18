import { useEffect, useRef } from 'react'
import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import confetti from 'canvas-confetti'
import { useProfile } from '../../context/ProfileContext'
import { supabase } from '../../services/supabase'
import { useLocation } from 'react-router-dom'

export function Tutorial() {
    const { profile } = useProfile()
    const location = useLocation()
    const driverObj = useRef<any>(null)

    useEffect(() => {
        if (!profile) return

        // 1. Only run tutorial on the VistaGeneral (Dashboard) page
        const isDashboard =
            location.pathname === '/vista-general' ||
            location.pathname === '/' ||
            location.pathname === '/joint/vista-general' ||
            location.pathname === '/joint'

        if (!isDashboard) return

        // 2. Control logic for showing the tutorial
        const searchParams = new URLSearchParams(location.search)
        const isForceTour = searchParams.get('tour') === 'true' || sessionStorage.getItem('controlat_start_tour') === 'true'

        const hasCompletedInCloud = profile.has_seen_tutorial === true
        const localKey = `tutorial_completed_${profile.id}`
        const hasCompletedLocally = localStorage.getItem(localKey) === 'true'

        if (isForceTour || (!hasCompletedInCloud && !hasCompletedLocally)) {
            sessionStorage.removeItem('controlat_start_tour')
            // 3. Small delay to ensure the dashboard elements are rendered
            const timer = setTimeout(() => {
                initDriver()
            }, 900)
            return () => clearTimeout(timer)
        }
    }, [profile, location.pathname, location.search])

    const initDriver = () => {
        // Prevent multiple instances
        if (driverObj.current) return

        const allSteps = [
            {
                popover: {
                    title: `
                        <div class="flex items-center gap-2.5">
                            <span class="w-8 h-8 rounded-xl bg-indigo-500/15 dark:bg-indigo-400/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-base shadow-sm">🚀</span>
                            <div>
                                <span class="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block">¡Bienvenido a ControlaT!</span>
                                <span class="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Tu Centro de Mando</span>
                            </div>
                        </div>
                    `,
                    description: `
                        <div class="space-y-3 mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <p class="leading-relaxed">ControlaT transforma el desorden de tus finanzas en <b>claridad total y crecimiento patrimonial</b>.</p>
                            <div class="p-2.5 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/50 border border-indigo-200/60 dark:border-indigo-800/50 text-indigo-950 dark:text-indigo-200 text-xs flex items-start gap-2">
                                <span class="text-sm">💡</span>
                                <span class="leading-snug"><b>Recorrido Pro:</b> En 60 segundos conocerás los 6 motores esenciales para dominar tu economía.</span>
                            </div>
                        </div>
                    `,
                }
            },
            {
                element: '#dashboard-balance',
                popover: {
                    title: `
                        <div class="flex items-center gap-2.5">
                            <span class="w-8 h-8 rounded-xl bg-emerald-500/15 dark:bg-emerald-400/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-base shadow-sm">💰</span>
                            <div>
                                <span class="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block">Radar de Patrimonio</span>
                                <span class="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Activos vs. Deudas</span>
                            </div>
                        </div>
                    `,
                    description: `
                        <div class="space-y-3 mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <p class="leading-relaxed">Tu <b>Patrimonio Neto</b> es tu métrica reina: equivale al dinero en tus cuentas y activos menos lo que debes en tarjetas y préstamos.</p>
                            <div class="p-2.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200/60 dark:border-emerald-800/50 text-emerald-950 dark:text-emerald-200 text-xs flex items-start gap-2">
                                <span class="text-sm">✨</span>
                                <span class="leading-snug"><b>Multidivisa:</b> Desliza las tarjetas para ver tus cuentas bancarias en PEN, USD o efectivo.</span>
                            </div>
                        </div>
                    `,
                    side: "bottom" as const,
                    align: 'start' as const
                }
            },
            {
                element: '#stats-flows',
                popover: {
                    title: `
                        <div class="flex items-center gap-2.5">
                            <span class="w-8 h-8 rounded-xl bg-amber-500/15 dark:bg-amber-400/20 text-amber-600 dark:text-amber-400 flex items-center justify-center text-base shadow-sm">⚡</span>
                            <div>
                                <span class="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block">Flujos del Mes</span>
                                <span class="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Ingresos vs. Gastos</span>
                            </div>
                        </div>
                    `,
                    description: `
                        <div class="space-y-3 mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <p class="leading-relaxed">Monitorea en tiempo real la velocidad de tu dinero este mes. Toca cualquiera de las dos tarjetas para ver su historial detallado.</p>
                            <div class="p-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/50 border border-amber-200/60 dark:border-amber-800/50 text-amber-950 dark:text-amber-200 text-xs flex items-start gap-2">
                                <span class="text-sm">📊</span>
                                <span class="leading-snug"><b>Regla de Oro:</b> Asegúrate de que tus gastos no superen el 80% de tus ingresos para destinar al menos 20% al ahorro.</span>
                            </div>
                        </div>
                    `,
                    side: "bottom" as const,
                    align: 'center' as const
                }
            },
            {
                element: '#oracle-widget',
                popover: {
                    title: `
                        <div class="flex items-center gap-2.5">
                            <span class="w-8 h-8 rounded-xl bg-purple-500/15 dark:bg-purple-400/20 text-purple-600 dark:text-purple-400 flex items-center justify-center text-base shadow-sm">🔮</span>
                            <div>
                                <span class="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block">El Oráculo Financiero</span>
                                <span class="text-[11px] font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider">Inteligencia Artificial</span>
                            </div>
                        </div>
                    `,
                    description: `
                        <div class="space-y-3 mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <p class="leading-relaxed">Tu copiloto financiero inteligente. Analiza tus hábitos de consumo, detecta micro-gastos y proyecta alertas antes de fin de mes.</p>
                            <div class="p-2.5 rounded-xl bg-purple-50/90 dark:bg-purple-950/50 border border-purple-200/60 dark:border-purple-800/50 text-purple-950 dark:text-purple-200 text-xs flex items-start gap-2">
                                <span class="text-sm">🧠</span>
                                <span class="leading-snug"><b>Consejo IA:</b> Revisa sus recomendaciones semanales para optimizar tus decisiones de compra.</span>
                            </div>
                        </div>
                    `,
                    side: "top" as const,
                    align: 'center' as const
                }
            },
            {
                element: '#quick-actions',
                popover: {
                    title: `
                        <div class="flex items-center gap-2.5">
                            <span class="w-8 h-8 rounded-xl bg-blue-500/15 dark:bg-blue-400/20 text-blue-600 dark:text-blue-400 flex items-center justify-center text-base shadow-sm">⚡</span>
                            <div>
                                <span class="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block">Registro Ultra-Rápido</span>
                                <span class="text-[11px] font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Atajos Express & Teclado</span>
                            </div>
                        </div>
                    `,
                    description: `
                        <div class="space-y-3 mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <p class="leading-relaxed">Registrar movimientos toma solo 2 segundos. Diseñado para ser ultra veloz con atajos directos y teclado optimizado.</p>
                            <div class="p-2.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/50 border border-blue-200/60 dark:border-blue-800/50 text-blue-950 dark:text-blue-200 text-xs flex items-start gap-2">
                                <span class="text-sm">⚡</span>
                                <span class="leading-snug"><b>Atajo de Teclado:</b> Presiona <kbd class="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px] font-bold shadow-xs">N</kbd> o <kbd class="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[10px] font-bold shadow-xs">+</kbd> en cualquier pantalla.</span>
                            </div>
                        </div>
                    `,
                    side: "top" as const,
                    align: 'end' as const
                }
            },
            {
                element: '#health-score',
                popover: {
                    title: `
                        <div class="flex items-center gap-2.5">
                            <span class="w-8 h-8 rounded-xl bg-rose-500/15 dark:bg-rose-400/20 text-rose-600 dark:text-rose-400 flex items-center justify-center text-base shadow-sm">❤️</span>
                            <div>
                                <span class="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block">Salud Financiera</span>
                                <span class="text-[11px] font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider">Score Dinámico (0 a 100)</span>
                            </div>
                        </div>
                    `,
                    description: `
                        <div class="space-y-3 mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <p class="leading-relaxed">Un puntaje que mide tu resiliencia: tasa de ahorro, fondo de emergencia y nivel de endeudamiento controlado.</p>
                            <div class="p-2.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/50 border border-rose-200/60 dark:border-rose-800/50 text-rose-950 dark:text-rose-200 text-xs flex items-start gap-2">
                                <span class="text-sm">🏆</span>
                                <span class="leading-snug"><b>Gamificación:</b> Mantén tu score por encima de 80 para desbloquear insignias y logros de dominio financiero.</span>
                            </div>
                        </div>
                    `,
                    side: "top" as const,
                    align: 'center' as const
                }
            },
            {
                element: '#nav-item-budgets',
                popover: {
                    title: `
                        <div class="flex items-center gap-2.5">
                            <span class="w-8 h-8 rounded-xl bg-teal-500/15 dark:bg-teal-400/20 text-teal-600 dark:text-teal-400 flex items-center justify-center text-base shadow-sm">🐷</span>
                            <div>
                                <span class="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block">Presupuestos Inteligentes</span>
                                <span class="text-[11px] font-semibold text-teal-600 dark:text-teal-400 uppercase tracking-wider">Gasta sin Culpa</span>
                            </div>
                        </div>
                    `,
                    description: `
                        <div class="space-y-3 mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <p class="leading-relaxed">Define límites mensuales por categoría (Comida, Salidas, Transporte). Te alertaremos con semáforos antes de que te pases.</p>
                            <div class="p-2.5 rounded-xl bg-teal-50/90 dark:bg-teal-950/50 border border-teal-200/60 dark:border-teal-800/50 text-teal-950 dark:text-teal-200 text-xs flex items-start gap-2">
                                <span class="text-sm">🛡️</span>
                                <span class="leading-snug"><b>Libertad:</b> Un presupuesto no te frena, te da la tranquilidad de gastar exactamente lo planeado.</span>
                            </div>
                        </div>
                    `,
                    side: "right" as const,
                    align: 'start' as const
                }
            },
            {
                element: '#nav-item-calendar',
                popover: {
                    title: `
                        <div class="flex items-center gap-2.5">
                            <span class="w-8 h-8 rounded-xl bg-cyan-500/15 dark:bg-cyan-400/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-base shadow-sm">📅</span>
                            <div>
                                <span class="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block">Calendario Financiero</span>
                                <span class="text-[11px] font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">Cero Sorpresas</span>
                            </div>
                        </div>
                    `,
                    description: `
                        <div class="space-y-3 mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <p class="leading-relaxed">Tus pagos fijos, suscripciones (Netflix, Spotify) y cuotas bancarias ordenadas en el tiempo para que nunca pagues moras.</p>
                            <div class="p-2.5 rounded-xl bg-cyan-50/90 dark:bg-cyan-950/50 border border-cyan-200/60 dark:border-cyan-800/50 text-cyan-950 dark:text-cyan-200 text-xs flex items-start gap-2">
                                <span class="text-sm">🔔</span>
                                <span class="leading-snug"><b>Puntualidad:</b> Recibirás recordatorios automáticos antes de cada fecha de vencimiento.</span>
                            </div>
                        </div>
                    `,
                    side: "right" as const,
                    align: 'start' as const
                }
            },
            {
                popover: {
                    title: `
                        <div class="flex items-center gap-2.5">
                            <span class="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-base shadow-md">🎯</span>
                            <div>
                                <span class="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block">¡Listo para Conquistar!</span>
                                <span class="text-[11px] font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wider">Tu Imperio te Espera</span>
                            </div>
                        </div>
                    `,
                    description: `
                        <div class="space-y-3 mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <p class="leading-relaxed">Ya conoces las herramientas esenciales. Tu primer paso recomendado: <b>registra tu primer movimiento o vincula tus billeteras</b>.</p>
                            <div class="p-2.5 rounded-xl bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/40 dark:to-purple-950/40 border border-indigo-200/60 dark:border-indigo-800/50 text-indigo-950 dark:text-indigo-200 text-xs flex items-start gap-2">
                                <span class="text-sm">🌟</span>
                                <span class="leading-snug">Recuerda que si te surge cualquier duda, el <b>Centro de Ayuda</b> y el <b>Asistente IA</b> están a un solo clic.</span>
                            </div>
                        </div>
                    `,
                }
            }
        ]

        // Only include steps whose target element exists in the DOM (e.g. handles mobile vs desktop gracefully)
        const validSteps = allSteps.filter(step => !step.element || document.querySelector(step.element) !== null)

        if (validSteps.length === 0) return

        let activeElement: Element | null = null
        let activeSide: string = 'bottom'

        const updatePointingHand = (targetEl: Element | null, side: string = 'bottom') => {
            let pointer = document.getElementById('driver-pointing-hand')
            if (!targetEl) {
                if (pointer) {
                    pointer.style.opacity = '0'
                    pointer.style.pointerEvents = 'none'
                }
                return
            }

            if (!pointer) {
                pointer = document.createElement('div')
                pointer.id = 'driver-pointing-hand'
                document.body.appendChild(pointer)
            }

            const rect = targetEl.getBoundingClientRect()
            let icon = '👇'
            let animClass = 'hand-anim-down'
            let top = 0
            let left = 0
            let transform = 'none'

            if (side === 'top' || side === 'bottom') {
                icon = '👇'
                animClass = 'hand-anim-down'
                top = Math.max(12, rect.top - 44)
                left = rect.left + rect.width / 2
                transform = 'translateX(-50%)'
            } else if (side === 'right') {
                icon = '👉'
                animClass = 'hand-anim-right'
                top = rect.top + rect.height / 2
                left = Math.max(12, rect.left - 84)
                transform = 'translateY(-50%)'
            } else {
                icon = '👈'
                animClass = 'hand-anim-left'
                top = rect.top + rect.height / 2
                left = rect.right + 14
                transform = 'translateY(-50%)'
            }

            pointer.className = `hand-pointer-container ${animClass}`
            pointer.style.top = `${top}px`
            pointer.style.left = `${left}px`
            pointer.style.transform = transform
            pointer.style.opacity = '1'

            pointer.innerHTML = `
                <div class="hand-pointer-badge">
                    <span class="hand-pointer-icon">${icon}</span>
                    <span class="hand-pointer-text">¡Aquí!</span>
                </div>
            `
        }

        const removePointingHand = () => {
            const pointer = document.getElementById('driver-pointing-hand')
            if (pointer) pointer.remove()
        }

        const handleReposition = () => {
            if (activeElement) {
                updatePointingHand(activeElement, activeSide)
            }
        }

        window.addEventListener('scroll', handleReposition, { passive: true })
        window.addEventListener('resize', handleReposition, { passive: true })

        driverObj.current = driver({
            showProgress: true,
            animate: true,
            allowClose: true,
            overlayColor: 'rgba(15, 23, 42, 0.82)',
            stagePadding: 8,
            stageRadius: 16,
            popoverClass: 'controlat-driver-popover',
            doneBtnText: "¡Empezar mi Imperio! 🚀",
            nextBtnText: "Siguiente →",
            prevBtnText: "← Atrás",
            progressText: 'Paso {{current}} de {{total}}',
            steps: validSteps,
            onHighlightStarted: (element, step) => {
                activeElement = element || null
                activeSide = (step as any)?.popover?.side || 'bottom'

                if (element) {
                    element.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                        inline: 'nearest'
                    })
                    // Give a tiny tick for scroll before placing the hand
                    setTimeout(() => {
                        updatePointingHand(element, activeSide)
                    }, 250)
                } else {
                    updatePointingHand(null)
                }
            },
            onDeselected: () => {
                updatePointingHand(null)
            },
            onDestroyStarted: () => {
                window.removeEventListener('scroll', handleReposition)
                window.removeEventListener('resize', handleReposition)
                removePointingHand()
                const isFinished = !driverObj.current?.hasNextStep()
                driverObj.current?.destroy()
                driverObj.current = null
                completeTutorial(isFinished)
            },
        })

        driverObj.current.drive()
    }

    const completeTutorial = async (celebrate = false) => {
        if (!profile) return

        if (celebrate) {
            try {
                confetti({
                    particleCount: 80,
                    spread: 70,
                    origin: { y: 0.65 },
                    colors: ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6']
                })
            } catch (e) {
                // confetti fallback
            }
        }

        localStorage.setItem(`tutorial_completed_${profile.id}`, 'true')

        try {
            const cachedKey = `profile_cache_${profile.id}`
            const cached = localStorage.getItem(cachedKey)
            if (cached) {
                const parsed = JSON.parse(cached)
                parsed.has_seen_tutorial = true
                localStorage.setItem(cachedKey, JSON.stringify(parsed))
            }
        } catch (e) {
            console.error("Error patching profile cache", e)
        }

        try {
            await supabase.from('profiles').update({ has_seen_tutorial: true }).eq('id', profile.id)
        } catch (e) {
            console.error("Error saving tutorial state", e)
        }
    }

    return null
}
