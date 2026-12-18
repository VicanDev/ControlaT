// @ts-nocheck
// =====================================================
// CONTROLAT — FIREBASE REMOTE CONFIG SERVICE
// =====================================================
// Permite controlar en tiempo real (sin actualizar la app en Play Store):
// 1. Banners promocionales por plataforma (all, web_only, android_only)
// 2. Experimentos A/B de precios
// 3. Interruptores de emergencia (Kill-Switches) para funciones externas
// 4. Avisos de versión mínima requerida
// =====================================================

import { initializeApp, getApps } from 'firebase/app'
import { getRemoteConfig, fetchAndActivate, getString, getBoolean, getNumber } from 'firebase/remote-config'

// Configuración pública de Firebase desde variables de entorno
const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'tracker-gastos',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
}

// Valores por defecto seguros (Respaldo si el dispositivo está offline o no hay Firebase)
const DEFAULT_CONFIG = {
    promo_banner_active: false,
    promo_banner_title: '¡Oferta Especial de Lanzamiento!',
    promo_banner_text: 'Obtén el Plan VIP con 30% de descuento este mes.',
    promo_target_platform: 'all', // 'all' | 'web_only' | 'android_only'
    promo_discount_percent: 30,
    
    // Kill-switches
    feature_whatsapp_assistant_enabled: true,
    feature_payment_detector_enabled: true,
    feature_joint_accounts_enabled: true,

    // Versión mínima de la app
    min_required_version: '1.0.0',
    maintenance_mode: false,
}

let remoteConfigInstance = null

export const remoteConfigService = {
    /**
     * Inicializar Firebase Remote Config
     */
    init: async () => {
        try {
            if (!firebaseConfig.apiKey) {
                console.log('ℹ️ Firebase Remote Config: Usando valores por defecto locales (sin apiKey)')
                return
            }

            const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]
            remoteConfigInstance = getRemoteConfig(app)

            // Asignar valores por defecto locales
            remoteConfigInstance.defaultConfig = DEFAULT_CONFIG

            // Tiempo de caché (1 hora en producción, 1 min en desarrollo)
            remoteConfigInstance.settings.minimumFetchIntervalMillis = import.meta.env.DEV ? 60000 : 3600000

            const activated = await fetchAndActivate(remoteConfigInstance)
            if (activated) {
                console.log('🚀 Firebase Remote Config actualizado en tiempo real desde la nube')
            }
        } catch (e) {
            console.warn('⚠️ Remote Config fetch warning (safe fallback used):', e?.message)
        }
    },

    /**
     * Obtener valor de bandera booleana
     */
    getBoolean: (key: string): boolean => {
        if (!remoteConfigInstance) return DEFAULT_CONFIG[key] ?? false
        try {
            return getBoolean(remoteConfigInstance, key)
        } catch {
            return DEFAULT_CONFIG[key] ?? false
        }
    },

    /**
     * Obtener valor de texto
     */
    getString: (key: string): string => {
        if (!remoteConfigInstance) return DEFAULT_CONFIG[key] ?? ''
        try {
            return getString(remoteConfigInstance, key)
        } catch {
            return DEFAULT_CONFIG[key] ?? ''
        }
    },

    /**
     * Obtener valor numérico
     */
    getNumber: (key: string): number => {
        if (!remoteConfigInstance) return DEFAULT_CONFIG[key] ?? 0
        try {
            return getNumber(remoteConfigInstance, key)
        } catch {
            return DEFAULT_CONFIG[key] ?? 0
        }
    }
}
