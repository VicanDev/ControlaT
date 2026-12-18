// ─────────────────────────────────────────────────────────────────────
// Servicio de Asistente de WhatsApp para ControlaT
// ─────────────────────────────────────────────────────────────────────
// Gestiona la vinculación/desvinculación del número de WhatsApp del
// usuario con su cuenta de ControlaT.
// ─────────────────────────────────────────────────────────────────────

import { supabase } from './supabase'

// Número de WhatsApp oficial de ControlaT (se reemplazará con el real de Meta)
// Formato: código de país + número, sin espacios ni "+"
export const CONTROLAT_WHATSAPP_NUMBER = "51997528170"
export const CONTROLAT_WHATSAPP_DISPLAY = "+51 997 528 170"

export const whatsappService = {
    /**
     * Obtiene el número de WhatsApp vinculado del usuario actual.
     */
    async getLinkedPhone(): Promise<{ phone: string | null; linkedAt: string | null }> {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return { phone: null, linkedAt: null }

        const { data, error } = await supabase
            .from("profiles")
            .select("whatsapp_phone, whatsapp_linked_at")
            .eq("id", user.id)
            .single()

        if (error || !data) return { phone: null, linkedAt: null }

        return {
            phone: data.whatsapp_phone || null,
            linkedAt: data.whatsapp_linked_at || null
        }
    },

    /**
     * Vincula un número de WhatsApp a la cuenta del usuario.
     * Normaliza el número automáticamente (elimina "+", espacios y guiones).
     * @param rawPhone Número tal como lo escribió el usuario (ej: "+51 987 654 321")
     */
    async linkPhone(rawPhone: string): Promise<{ success: boolean; error?: string }> {
        // Normalizar: solo dígitos
        const normalized = rawPhone.replace(/\D/g, "")

        if (normalized.length < 9) {
            return { success: false, error: "El número de teléfono no es válido. Verifica que incluya el código de país." }
        }

        const { data, error } = await supabase.rpc("link_whatsapp_phone", {
            p_phone: normalized
        })

        if (error) {
            console.error("Error vinculando WhatsApp:", error)
            return { success: false, error: "No se pudo vincular el número. Intenta de nuevo." }
        }

        return data as { success: boolean; error?: string }
    },

    /**
     * Desvincula el número de WhatsApp de la cuenta del usuario.
     */
    async unlinkPhone(): Promise<{ success: boolean; error?: string }> {
        const { data, error } = await supabase.rpc("unlink_whatsapp_phone")

        if (error) {
            console.error("Error desvinculando WhatsApp:", error)
            return { success: false, error: "No se pudo desvincular. Intenta de nuevo." }
        }

        return data as { success: boolean; error?: string }
    },

    /**
     * Genera la URL de WhatsApp para abrir el chat con el bot oficial.
     * Incluye un mensaje pre-cargado de saludo/vinculación.
     */
    generateChatUrl(userName?: string): string {
        const greeting = userName
            ? `Hola ControlaT, soy ${userName}! Quiero vincular mi WhatsApp con mi cuenta.`
            : "Hola ControlaT! Quiero vincular mi WhatsApp con mi cuenta."

        return `https://wa.me/${CONTROLAT_WHATSAPP_NUMBER}?text=${encodeURIComponent(greeting)}`
    },

    /**
     * Formatea un número de teléfono para mostrarlo con formato amigable.
     * Ejemplo: "51987654321" → "+51 987 654 321"
     */
    formatPhoneDisplay(phone: string): string {
        const digits = phone.replace(/\D/g, "")
        if (digits.startsWith("51") && digits.length === 11) {
            // Perú: +51 XXX XXX XXX
            return `+51 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`
        }
        // Formato genérico
        return `+${digits}`
    }
}
