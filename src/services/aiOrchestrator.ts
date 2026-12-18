// =====================================================
// CONTROLAT - AI ORCHESTRATOR
// Sistema de fallback multinivel para insights
// Optimizado para usar ML Local como servicio principal
// =====================================================

import type { Transaction } from '../types'
import type { AIInsight } from '../types/jointAccount'
import geminiServiceProxy from './geminiProxy' // Secure backend proxy (for future use)
import { mlLocalService } from './mlLocal'
import { basicStatsService } from './basicStats'
import type { CurrencyCode } from '../context/CurrencyContext'
import { logger } from '../utils/logger'

export class AIOrchestrator {
    // Gemini Pro habilitado via Supabase Edge Function (API key segura en el servidor)
    private useGemini = true

    /**
     * Generar insight con sistema de fallback automático
     * Nivel 1: Gemini Pro via Supabase Edge Function (Primary - calidad 100%)
     * Nivel 2: ML Local (Fallback - calidad 70%, sin dependencias externas)
     * Nivel 3: Basic Stats (Last resort - siempre funciona)
     */
    async generateInsight(
        userId: string,
        transactions: Transaction[],
        currencyCode: CurrencyCode = 'PEN'
    ): Promise<AIInsight> {
        // Try Gemini Pro only if explicitly enabled
        if (this.useGemini) {
            try {
                const result = await geminiServiceProxy.generateInsight(userId, transactions, currencyCode)
                logger.log('🤖 Used Gemini Pro Secure Proxy (Quality: 100%)')
                return result
            } catch (error) {
                logger.warn('⚠️ Gemini failed, falling back to ML Local:', error)
            }
        }

        // Primary: ML Local (reliable, good quality, no external dependencies)
        try {
            const result = await mlLocalService.generateInsight(userId, transactions, currencyCode)
            logger.log('🔧 Used ML Local (Quality: 70%)')
            return result
        } catch (error) {
            logger.warn('⚠️ ML Local failed, falling back to Basic Stats:', error)
        }

        // Last resort: Basic Stats (always works)
        const result = await basicStatsService.generateInsight(userId, transactions, currencyCode)
        logger.log('📊 Used Basic Stats (Quality: 40%)')
        return result
    }

    /**
     * Enable Gemini Pro (call when API key is properly configured)
     */
    enableGemini() {
        this.useGemini = true
        logger.log('✅ Gemini Pro enabled')
    }

    /**
     * Disable Gemini Pro (use ML Local as primary)
     */
    disableGemini() {
        this.useGemini = false
        logger.log('❌ Gemini Pro disabled, using ML Local')
    }

    /**
     * Get current system status
     */
    getStatus() {
        return {
            geminiEnabled: this.useGemini,
            currentTier: this.getCurrentTier()
        }
    }

    /**
     * Get current tier that will be used
     */
    private getCurrentTier(): 'gemini' | 'ml-local' | 'basic' {
        if (this.useGemini) {
            return 'gemini'
        } else {
            return 'ml-local'
        }
    }
}

// Export singleton instance
export const aiOrchestrator = new AIOrchestrator()
