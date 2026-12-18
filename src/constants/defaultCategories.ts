import type { Category } from '../types'

/**
 * Normaliza nombres de categorías ignorando mayúsculas, tildes y espacios.
 */
export function normalizeCategoryName(name: string): string {
    return (name || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
}

export interface StandardCategory {
    name: string
    type: 'expense' | 'income'
    icon: string
    color: string
    slug: string
}

/**
 * Categorías oficiales estándar globales de ControlaT con sus iconos y colores canónicos.
 */
export const STANDARD_DEFAULT_CATEGORIES: StandardCategory[] = [
    // Gastos
    { name: 'Alimentación', type: 'expense', icon: '🍽️', color: '#10B981', slug: 'food' },
    { name: 'Transporte', type: 'expense', icon: '🚗', color: '#3B82F6', slug: 'transport' },
    { name: 'Compras', type: 'expense', icon: '🛒', color: '#8B5CF6', slug: 'shopping' },
    { name: 'Servicios', type: 'expense', icon: '💡', color: '#F59E0B', slug: 'utilities' },
    { name: 'Salud', type: 'expense', icon: '🏥', color: '#EF4444', slug: 'health' },
    { name: 'Entretenimiento', type: 'expense', icon: '🎬', color: '#EC4899', slug: 'entertainment' },
    { name: 'Educación', type: 'expense', icon: '📚', color: '#06B6D4', slug: 'education' },
    { name: 'Hogar', type: 'expense', icon: '🏠', color: '#84CC16', slug: 'home' },
    { name: 'Cuidado Personal', type: 'expense', icon: '💆', color: '#F97316', slug: 'personal_care' },
    { name: 'Otros', type: 'expense', icon: '📦', color: '#64748B', slug: 'other' },
    // Ingresos
    { name: 'Salario', type: 'income', icon: '💰', color: '#10B981', slug: 'salary' },
    { name: 'Inversiones', type: 'income', icon: '📈', color: '#3B82F6', slug: 'investment' },
    { name: 'Premios y Regalos', type: 'income', icon: '🎁', color: '#8B5CF6', slug: 'gifts' },
    { name: 'Ventas', type: 'income', icon: '🏷️', color: '#F59E0B', slug: 'sales' },
    { name: 'Otros Ingresos', type: 'income', icon: '💵', color: '#64748B', slug: 'other_income' },
]

export const DEFAULT_CATEGORY_NAMES = STANDARD_DEFAULT_CATEGORIES
    .filter(c => c.type === 'expense')
    .map(c => c.name)

const NORMALIZED_DEFAULT_NAMES = new Set(
    STANDARD_DEFAULT_CATEGORIES.map((c) => normalizeCategoryName(c.name))
)

/**
 * Indica si el nombre dado coincide con una categoría predeterminada (insensible a mayúsculas/espacios/tildes).
 */
export function isDefaultCategoryName(name: string): boolean {
    return NORMALIZED_DEFAULT_NAMES.has(normalizeCategoryName(name))
}

export const DEFAULT_CATEGORY_NAME_ERROR =
    'No puedes usar un nombre de categoría predeterminada (Alimentación, Transporte, Compras, etc.). Elige otro nombre.'

/**
 * Deduplica y estandariza la lista de categorías para garantizar consistencia absoluta
 * entre la web y Android, unificando los iconos estándar y evitando repeticiones.
 */
export function deduplicateAndStandardizeCategories(categories: Category[], currentUserId?: string): Category[] {
    const seen = new Map<string, Category>()
    for (const c of categories) {
        const normName = normalizeCategoryName(c.name)
        const key = `${normName}|${c.type}`

        // Si coincide con una categoría estándar oficial, estandarizar su nombre, icono y color canónico
        const standard = STANDARD_DEFAULT_CATEGORIES.find(s => 
            normalizeCategoryName(s.name) === normName && s.type === c.type
        )

        const categoryToUse: Category = standard ? {
            ...c,
            name: standard.name,
            icon: standard.icon,
            color: standard.color,
            slug: standard.slug
        } : c

        const existing = seen.get(key)
        if (!existing) {
            seen.set(key, categoryToUse)
            continue
        }

        // Prioridad de selección:
        // 1. Categoría propia del usuario (user_id === currentUserId)
        // 2. Categoría creada por la pareja (user_id != null)
        // 3. Categoría global (user_id == null)
        const aIsMine = c.user_id === currentUserId
        const bIsMine = existing.user_id === currentUserId
        if (aIsMine && !bIsMine) {
            seen.set(key, categoryToUse)
        } else if (!aIsMine && bIsMine) {
            // Se mantiene el existente
        } else if (c.user_id != null && existing.user_id == null) {
            seen.set(key, categoryToUse)
        }
    }
    return Array.from(seen.values()).sort((a, b) => (a.name || '').localeCompare(b.name || ''))
}
