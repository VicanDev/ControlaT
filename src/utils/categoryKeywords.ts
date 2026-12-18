// =====================================================
// Category Keywords - Mapeo por Slugs Invariantes
// Keywords → slug técnico para categorización robusta
// Usa normalizeForComparison para comparación sin acentos
// =====================================================

import { normalizeForComparison } from './textUtils'

export interface CategoryKeyword {
    slug: string
    keywords: string[]
    priority: number // Higher = more specific
}

export const CATEGORY_KEYWORDS: CategoryKeyword[] = [
    { slug: 'transport', priority: 10, keywords: [
        'taxi', 'uber', 'cabify', 'beat', 'didi', 'indriver', 'easy taxi',
        'bus', 'combi', 'metro', 'tren', 'microbus', 'metropolitano', 'corredor',
        'pasaje', 'pasajes', 'boleto', 'ticket', 'tarjeta', 'recarga metropolitano',
        'gasolina', 'combustible', 'grifo', 'petroleo', 'diesel', 'gas', 'glp',
        'estacionamiento', 'cochera', 'parqueo', 'peaje', 'playa',
        'mecanico', 'llanta', 'taller', 'lavado', 'afinamiento',
        'aceite', 'bateria', 'frenos', 'revision', 'soat', 'seguro',
        'avion', 'vuelo', 'aeropuerto', 'latam', 'avianca', 'sky', 'jetsmart',
        'omnibus', 'cruz del sur', 'oltursa', 'movil tours',
        'bicicleta', 'scooter', 'moto', 'grua', 'multa'
    ]},
    { slug: 'food', priority: 9, keywords: [
        'almuerzo', 'desayuno', 'cena', 'comida', 'lonche', 'brunch',
        'restaurante', 'restaurant', 'chifa', 'polleria', 'cevicheria',
        'sangucheria', 'jugueria', 'carretilla',
        'delivery', 'pedidos ya', 'rappi', 'ubereats', 'glovo', 'pedido',
        'menu', 'plato', 'hamburguesa', 'pizza', 'pollo', 'ceviche', 'lomo saltado',
        'aji de gallina', 'causa', 'anticuchos', 'pachamanca', 'arroz', 'tallarin',
        'papa', 'yuca', 'camote', 'sopa', 'caldo', 'seco',
        'pan', 'leche', 'huevo', 'huevos', 'fideos', 'aceite', 'azucar',
        'harina', 'sal', 'mantequilla', 'queso', 'yogurt', 'carne', 'pescado',
        'verdura', 'verduras', 'fruta', 'frutas', 'ensalada',
        'cafe', 'cafeteria', 'starbucks', 'juan valdez',
        'bar', 'cerveza', 'trago', 'bebida', 'gaseosa', 'inca kola', 'coca cola',
        'chicha', 'pisco', 'ron', 'vino', 'agua', 'jugo', 'refresco',
        'dulce', 'chocolate', 'caramelo', 'galleta', 'galletas', 'chips', 'piqueo',
        'chizito', 'sublime', 'donofrio', 'dona pepa',
        'panaderia', 'pasteleria', 'torta',
        'bembos', 'kfc', 'mcdonald', 'burger king', 'china wok', 'norky', 'norkys',
        'pardos', 'la lucha', 'tanta'
    ]},
    { slug: 'shopping', priority: 8, keywords: [
        'supermercado', 'mercado', 'bodega', 'tienda', 'minimarket',
        'wong', 'plaza vea', 'metro', 'tottus', 'vivanda', 'mass', 'makro',
        'shopping', 'mall', 'centro comercial', 'jockey plaza', 'real plaza', 'mega plaza',
        'ropa', 'zapatos', 'zapatillas', 'polo', 'pantalon', 'camisa',
        'jean', 'shorts', 'terno', 'casaca', 'chompa', 'medias', 'calcetines',
        'ropa interior', 'sosten', 'calzon', 'pijama',
        'cartera', 'billetera', 'mochila', 'maleta', 'gorra', 'sombrero',
        'saga', 'ripley', 'oechsle', 'paris', 'topitop', 'platanitos', 'bata',
        'celular', 'laptop', 'tablet', 'audifonos', 'cargador',
        'cable', 'mouse', 'teclado', 'monitor',
        'compras', 'compre', 'adquiri', 'producto', 'articulo'
    ]},
    { slug: 'utilities', priority: 10, keywords: [
        'luz', 'electricidad', 'electrica', 'enel', 'edelnor',
        'agua', 'sedapal', 'sedalib',
        'internet', 'movistar', 'claro', 'entel', 'bitel',
        'cable', 'directv', 'star', 'netflix', 'spotify', 'youtube premium',
        'telefono', 'movil',
        'recarga', 'saldo', 'recargas',
        'wifi', 'fibra', 'fibra optica',
        'gas', 'balon', 'calidda'
    ]},
    { slug: 'entertainment', priority: 7, keywords: [
        'cine', 'pelicula', 'cineplanet', 'cinemark',
        'concierto', 'show', 'evento', 'fiesta', 'disco', 'discoteca',
        'juego', 'videojuego', 'steam', 'playstation', 'xbox', 'nintendo',
        'suscripcion', 'membresia',
        'salida', 'paseo', 'diversion'
    ]},
    { slug: 'health', priority: 9, keywords: [
        'farmacia', 'botica', 'inkafarma', 'mifarma',
        'doctor', 'medico', 'consulta', 'cita',
        'medicina', 'medicamento', 'pastilla', 'jarabe', 'tratamiento',
        'hospital', 'clinica', 'emergencia',
        'dentista', 'odontologo', 'ortodoncia',
        'examen', 'analisis', 'laboratorio', 'radiografia',
        'terapia', 'fisioterapia', 'psicologo'
    ]},
    { slug: 'education', priority: 8, keywords: [
        'libro', 'libros', 'libreria',
        'curso', 'capacitacion', 'taller', 'seminario',
        'universidad', 'facultad', 'carrera',
        'colegio', 'escuela', 'nido', 'guarderia',
        'matricula', 'pension', 'mensualidad',
        'utiles', 'cuaderno', 'lapicero', 'mochila'
    ]},
    { slug: 'home', priority: 7, keywords: [
        'alquiler', 'renta', 'arrendamiento',
        'mantenimiento', 'reparacion', 'arreglo',
        'mueble', 'muebles', 'decoracion',
        'limpieza', 'detergente', 'jabon', 'escoba',
        'ferreteria', 'herramienta', 'pintura'
    ]},
    { slug: 'personal_care', priority: 6, keywords: [
        'peluqueria', 'salon', 'corte de pelo',
        'barberia', 'barbero',
        'spa', 'masaje', 'relajacion',
        'maquillaje', 'cosmeticos', 'perfume', 'colonia',
        'shampoo', 'champu', 'crema', 'desodorante'
    ]},
    { slug: 'debt', priority: 10, keywords: [
        'prestamo', 'prestado', 'presta',
        'debo', 'adeudo', 'deuda', 'cuota',
        'banco', 'credito', 'tarjeta',
        'interes', 'mora'
    ]},
    { slug: 'savings', priority: 8, keywords: [
        'ahorro', 'ahorre', 'guarde',
        'inversion', 'inverti',
        'deposito', 'cuenta', 'plazo fijo'
    ]},
    { slug: 'gifts', priority: 6, keywords: [
        'regalo', 'obsequio', 'presente',
        'donacion', 'caridad', 'ayuda',
        'cumpleanos', 'navidad', 'ano nuevo'
    ]}
]

/** Slug por defecto cuando no hay coincidencia */
export const DEFAULT_CATEGORY_SLUG = 'other'

/** Etiquetas en español para mostrar slugs al usuario */
export const SLUG_LABELS: Record<string, string> = {
    transport: 'Transporte',
    food: 'Alimentación',
    shopping: 'Compras',
    utilities: 'Servicios',
    entertainment: 'Entretenimiento',
    health: 'Salud',
    education: 'Educación',
    home: 'Hogar',
    personal_care: 'Cuidado Personal',
    debt: 'Deudas',
    savings: 'Ahorro',
    gifts: 'Regalos',
    other: 'Otros',
}

function escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Detecta el slug de categoría más apropiado basado en palabras clave.
 * Usa normalización para comparación robusta (acentos, mayúsculas).
 * Retorna null si no hay coincidencia (usar fallback DEFAULT_CATEGORY_SLUG).
 */
export function detectCategorySlugFromText(text: string): string | null {
    const normalizedInput = normalizeForComparison(text)

    let bestMatch: { slug: string; priority: number; matchCount: number } | null = null

    for (const cat of CATEGORY_KEYWORDS) {
        let matchCount = 0

        for (const keyword of cat.keywords) {
            const normalizedKeyword = normalizeForComparison(keyword)
            const regex = new RegExp(`\\b${escapeRegex(normalizedKeyword)}\\b`)
            if (regex.test(normalizedInput)) {
                matchCount++
            }
        }

        if (matchCount > 0) {
            const score = matchCount * cat.priority
            if (!bestMatch || score > (bestMatch.matchCount * bestMatch.priority)) {
                bestMatch = { slug: cat.slug, priority: cat.priority, matchCount }
            }
        }
    }

    return bestMatch ? bestMatch.slug : null
}

/**
 * @deprecated Use detectCategorySlugFromText instead. Mantenido por compatibilidad.
 */
export function detectCategoryFromText(text: string): string | null {
    return detectCategorySlugFromText(text)
}

/**
 * Obtiene todos los slugs que coinciden con el texto (para sugerencias múltiples)
 */
export function getAllCategorySlugMatches(text: string): string[] {
    const normalizedInput = normalizeForComparison(text)
    const matches: string[] = []

    for (const cat of CATEGORY_KEYWORDS) {
        for (const keyword of cat.keywords) {
            const normalizedKeyword = normalizeForComparison(keyword)
            const regex = new RegExp(`\\b${escapeRegex(normalizedKeyword)}\\b`)
            if (regex.test(normalizedInput)) {
                if (!matches.includes(cat.slug)) matches.push(cat.slug)
                break
            }
        }
    }
    return matches
}
