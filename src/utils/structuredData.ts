/**
 * Serializa JSON-LD de forma segura para inyectarlo en <script>.
 * Evita cierres de etiqueta inesperados y secuencias HTML peligrosas (OWASP XSS mitigation).
 */
export function toSafeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

