/**
 * =====================================================
 * CONTROLAT - Founders Club Service
 * Consulta eficiente al conteo de suscriptores PRO
 * =====================================================
 */

import { supabase } from './supabase'

export async function fetchProSubscriberCount(): Promise<number> {
    const { data, error } = await supabase.rpc('count_pro_subscribers')
    if (error) return 0
    return typeof data === 'number' ? data : 0
}
