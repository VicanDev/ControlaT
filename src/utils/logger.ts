/**
 * ControlaT - Safe Production Logger
 * En desarrollo (DEV): muestra logs completos en consola para depuración.
 * En producción (PROD): suprime logs e información sensible para mitigar OWASP A09 (Security Logging Failures).
 */

const IS_DEV = import.meta.env.DEV

export const logger = {
    log: (...args: unknown[]): void => {
        if (IS_DEV) {
            console.log(...args)
        }
    },
    info: (...args: unknown[]): void => {
        if (IS_DEV) {
            console.info(...args)
        }
    },
    warn: (...args: unknown[]): void => {
        if (IS_DEV) {
            console.warn(...args)
        }
    },
    error: (...args: unknown[]): void => {
        // En producción mantenemos console.error para monitoreo (Sentry / logs de error)
        console.error(...args)
    },
    debug: (...args: unknown[]): void => {
        if (IS_DEV) {
            console.debug(...args)
        }
    }
}

export default logger
