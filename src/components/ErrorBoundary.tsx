import { Component, type ErrorInfo, type ReactNode } from 'react'
import * as Sentry from '@sentry/react'

interface Props {
    children?: ReactNode
}

interface State {
    hasError: boolean
    error: Error | null
    autoReloading: boolean
    recoveryFailed: boolean
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
        autoReloading: false,
        recoveryFailed: false
    }

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error, autoReloading: false, recoveryFailed: false }
    }

    public componentDidMount() {
        // Si la app arrancó bien, limpiar cualquier marca previa de recuperación
        sessionStorage.removeItem('controlat_chunk_recovery_attempted')
    }

    private isChunkError(error: Error | null): boolean {
        return !!error && (
            error.message.includes('Failed to fetch dynamically imported module') ||
            error.message.includes('Importing a module script failed')
        )
    }

    private async clearAppCaches() {
        if (!('caches' in window)) return
        try {
            const cacheKeys = await caches.keys()
            await Promise.all(cacheKeys.map((key) => caches.delete(key)))
        } catch (error) {
            console.warn('No se pudo limpiar caché de la app:', error)
        }
    }

    private recoverFromChunkError = async () => {
        const recoveryKey = 'controlat_chunk_recovery_attempted'
        const alreadyAttempted = sessionStorage.getItem(recoveryKey) === 'true'

        if (alreadyAttempted) {
            this.setState({ autoReloading: false, recoveryFailed: true })
            return
        }

        sessionStorage.setItem(recoveryKey, 'true')
        this.setState({ autoReloading: true })

        await this.clearAppCaches()

        const url = new URL(window.location.href)
        url.searchParams.set('reload', Date.now().toString())
        window.location.replace(url.toString())
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        // Log to console for development
        console.error('Uncaught error:', error, errorInfo)

        // Send to Sentry for tracking
        Sentry.captureException(error, {
            contexts: {
                react: {
                    componentStack: errorInfo.componentStack,
                },
            },
        })
    }

    public componentDidUpdate(_prevProps: Props, prevState: State) {
        // Chunk mismatch after a deploy: attempt one guarded recovery only.
        if (this.state.hasError && !prevState.hasError) {
            if (this.isChunkError(this.state.error)) {
                this.recoverFromChunkError()
            }
        }
    }

    public render() {
        if (this.state.hasError) {
            // Check for chunk load error (Deployment mismatch)
            const isChunkError = this.isChunkError(this.state.error)

            if (isChunkError) {
                return (
                    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
                        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6 text-center">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
                            <h1 className="text-xl font-bold text-gray-900 mb-2">Actualizando aplicación...</h1>
                            <p className="text-gray-600 mb-4">
                                {this.state.recoveryFailed
                                    ? 'No pudimos recuperar la app automáticamente. Intenta una recarga manual única.'
                                    : 'Estamos aplicando la versión más reciente. Esto debería ocurrir solo una vez.'}
                            </p>
                            {this.state.recoveryFailed && (
                                <button
                                    className="w-full bg-primary-600 text-white py-2 px-4 rounded hover:bg-primary-700 transition"
                                    onClick={async () => {
                                        sessionStorage.removeItem('controlat_chunk_recovery_attempted')
                                        await this.clearAppCaches()
                                        window.location.replace(window.location.pathname)
                                    }}
                                >
                                    Reintentar una vez
                                </button>
                            )}
                        </div>
                    </div>
                )
            }

            return (
                <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
                    <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6">
                        <h1 className="text-xl font-bold text-red-600 mb-4">Algo salió mal</h1>
                        <p className="text-gray-600 mb-4">Se ha producido un error inesperado en la aplicación.</p>
                        <div className="bg-red-50 p-4 rounded text-sm text-red-800 font-mono mb-6 overflow-auto">
                            {this.state.error?.message}
                        </div>
                        <button
                            className="w-full bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 transition"
                            onClick={() => window.location.href = '/'}
                        >
                            Volver al Inicio
                        </button>
                    </div>
                </div>
            )
        }

        return this.props.children
    }
}
