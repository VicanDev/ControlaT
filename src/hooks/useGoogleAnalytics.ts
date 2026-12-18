import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import ReactGA from 'react-ga4'

export const useGoogleAnalytics = () => {
    const location = useLocation()

    useEffect(() => {
        const CONSENT_KEY = 'controlat_cookie_consent_v2'

        const initGA = () => {
            if (window.GA_INITIALIZED) return

            const localConsent = localStorage.getItem(CONSENT_KEY)
            if (localConsent) {
                try {
                    const parsed = JSON.parse(localConsent)
                    if (parsed.accepted === true) {
                        ReactGA.initialize('G-YCB37NHRHX')
                        window.GA_INITIALIZED = true
                    }
                } catch (e) {
                    console.error('Invalid consent JSON', e)
                }
            }
        }

        // 1. Try to init on mount
        initGA()

        // 2. Listen for "I accepted just now" event
        const handleConsentUpdate = () => {
            initGA()
            // If we just initialized, also track the current page immediately
            if (window.GA_INITIALIZED) {
                ReactGA.send({ hitType: "pageview", page: location.pathname + location.search, title: document.title })
            }
        }

        window.addEventListener('consent-updated', handleConsentUpdate)

        // 3. Track page view ONLY if initialized
        if (window.GA_INITIALIZED) {
            ReactGA.send({ hitType: "pageview", page: location.pathname + location.search, title: document.title })
        }

        return () => {
            window.removeEventListener('consent-updated', handleConsentUpdate)
        }
    }, [location])
}

// Add TS declaration for window
declare global {
    interface Window {
        GA_INITIALIZED: boolean
    }
}
