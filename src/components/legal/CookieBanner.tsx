import { useState, useEffect } from 'react'
import { X, Cookie } from 'lucide-react'
import { Button } from '../ui/Button'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { consentService } from '@/services/consents'

const CONSENT_STORAGE_KEY = 'controlat_cookie_consent_v2'

export function CookieBanner() {
    const [show, setShow] = useState(false)
    const [showDetails, setShowDetails] = useState(false)
    const { user } = useAuth()

    useEffect(() => {
        const checkConsent = async () => {
            // 1. Check LocalStorage FIRST (most reliable)
            const localConsent = localStorage.getItem(CONSENT_STORAGE_KEY)
            if (localConsent) {
                try {
                    const parsed = JSON.parse(localConsent)
                    // Verify it's valid
                    if (parsed.accepted !== undefined) {
                        return // Already consented
                    }
                } catch (e) {
                    // Invalid JSON, remove it
                    localStorage.removeItem(CONSENT_STORAGE_KEY)
                }
            }

            // 2. If logged in, check Database (Cross-Device Sync)
            if (user) {
                try {
                    const dbConsent = await consentService.getUserConsent(user.id)
                    if (dbConsent && dbConsent.cookies_accepted) {
                        // Sync to localStorage
                        localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({
                            accepted: true,
                            timestamp: dbConsent.consent_timestamp || new Date().toISOString(),
                            version: '2.0'
                        }))
                        return
                    }
                } catch (error) {
                    console.error('Error checking consent:', error)
                }
            }

            // 3. Show banner after delay
            setTimeout(() => setShow(true), 1500)
        }

        checkConsent()
    }, [user])

    const handleAccept = async () => {
        // Save to localStorage IMMEDIATELY
        const consentData = {
            accepted: true,
            timestamp: new Date().toISOString(),
            version: '2.0'
        }

        localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consentData))
        setShow(false)

        // Sync to DB in background (don't wait)
        if (user) {
            consentService.updateConsent(user.id, {
                cookiesAccepted: true,
                marketingAccepted: false
            }).catch(async (err) => {
                // Si no tiene consent previo (ej. login por OAuth), crear uno
                if (err?.message?.includes('No active consent found')) {
                    await consentService.logConsent({
                        userId: user.id,
                        termsAccepted: true,
                        privacyAccepted: true,
                        cookiesAccepted: true,
                        marketingAccepted: false
                    })
                } else {
                    console.error('Failed to sync consent to DB:', err)
                }
            })
        }

        // Signal other components (like Google Analytics) to start
        window.dispatchEvent(new Event('consent-updated'))
    }

    if (!show) return null

    return (
        <>
            {!showDetails ? (
                // Small Corner Banner (Default)
                <div className="fixed bottom-4 right-4 z-50 max-w-sm animate-in slide-in-from-bottom-5 duration-300">
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-zinc-200 dark:border-slate-700 p-4">
                        <div className="flex items-start gap-3">
                            <Cookie className="text-amber-600 flex-shrink-0 mt-0.5" size={20} />
                            <div className="flex-1">
                                <p className="text-sm text-zinc-700 dark:text-zinc-300 mb-3">
                                    Usamos cookies para mejorar tu experiencia.{' '}
                                    <button
                                        onClick={() => setShowDetails(true)}
                                        className="text-blue-600 hover:underline font-medium"
                                    >
                                        Más info
                                    </button>
                                </p>
                                <div className="flex gap-2">
                                    <Button
                                        onClick={handleAccept}
                                        size="sm"
                                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white h-8 text-xs"
                                    >
                                        Aceptar
                                    </Button>
                                    <button
                                        onClick={() => setShowDetails(true)}
                                        className="text-xs text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 underline"
                                    >
                                        Personalizar
                                    </button>
                                </div>
                            </div>
                            <button
                                onClick={handleAccept}
                                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                                aria-label="Cerrar"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                // Detailed Modal (Only if user clicks "More info")
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                                <Cookie className="text-amber-600" size={24} />
                                Configurar Cookies
                            </h3>
                            <button
                                onClick={() => setShowDetails(false)}
                                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
                            Solo usamos cookies esenciales para tu sesión y autenticación. No usamos cookies de terceros ni publicidad.
                        </p>

                        <div className="space-y-3 mb-6">
                            <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                                <input
                                    type="checkbox"
                                    checked={true}
                                    disabled
                                    className="mt-1 w-4 h-4"
                                />
                                <div className="flex-1">
                                    <h4 className="font-semibold text-sm text-zinc-900 dark:text-white mb-1">
                                        Cookies Esenciales <span className="text-xs text-green-600 dark:text-green-400">(Obligatorias)</span>
                                    </h4>
                                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                                        Necesarias para login, seguridad y funcionamiento básico.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <p className="text-xs text-zinc-500 mb-4">
                            Lee nuestra{' '}
                            <Link to="/legal/politica-cookies" className="text-blue-600 hover:underline" onClick={() => setShowDetails(false)}>
                                Política de Cookies
                            </Link>
                            {' '}para más información.
                        </p>

                        <div className="flex gap-3">
                            <Button
                                onClick={handleAccept}
                                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                            >
                                Aceptar y Continuar
                            </Button>
                            <Button
                                onClick={() => setShowDetails(false)}
                                variant="outline"
                            >
                                Volver
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}
