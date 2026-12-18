import { useEffect, useState } from 'react';

// Interface for the BeforeInstallPromptEvent
interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const InstallPWA = () => {
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [isInstalled, setIsInstalled] = useState(false);
    const [isIOS, setIsIOS] = useState(false);
    const [isAndroid, setIsAndroid] = useState(false);
    const [showIOSInstructions, setShowIOSInstructions] = useState(false);

    useEffect(() => {
        // Check if app is already installed
        if (window.matchMedia('(display-mode: standalone)').matches) {
            setIsInstalled(true);
        }

        // Detect Platform
        const userAgent = window.navigator.userAgent.toLowerCase();
        setIsIOS(/iphone|ipad|ipod/.test(userAgent));
        setIsAndroid(/android/.test(userAgent));

        const handler = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
        };

        window.addEventListener('beforeinstallprompt', handler);

        return () => {
            window.removeEventListener('beforeinstallprompt', handler);
        };
    }, []);

    const handleInstallClick = async () => {
        // If iOS or no prompt available (fallback), show instructions
        if (isIOS || !deferredPrompt) {
            setShowIOSInstructions(!showIOSInstructions);
            return;
        }

        await deferredPrompt.prompt();

        const { outcome } = await deferredPrompt.userChoice;

        if (outcome === 'accepted') {
            setDeferredPrompt(null);
        }
    };

    // Do not show if already installed
    if (isInstalled) return null;

    // ANDROID STRATEGY: Hide PWA button to force Play Store download
    if (isAndroid) return null;

    return (
        <div className="flex flex-col">
            <button
                onClick={handleInstallClick}
                className="flex items-center w-full px-4 py-2 mt-4 text-sm font-medium text-white transition-colors bg-emerald-600 rounded-lg hover:bg-emerald-700 group"
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-5 h-5 mr-3 transition-transform group-hover:scale-110"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                    />
                </svg>
                {isIOS ? 'Instalar en iPhone' : 'Instalar App'}
            </button>

            {showIOSInstructions && (
                <div className="mt-2 p-3 bg-blue-50 dark:bg-slate-800 rounded-lg text-xs text-gray-600 dark:text-gray-300 animate-in fade-in slide-in-from-top-2 border border-blue-100 dark:border-slate-700">
                    <p className="font-semibold mb-2 text-blue-700 dark:text-blue-300">
                        {isIOS ? 'Pasos para iPhone:' : 'Si no aparece el aviso:'}
                    </p>
                    {isIOS ? (
                        <ol className="list-decimal list-inside space-y-1.5 ml-1">
                            <li>Toca el botón <span className="font-bold">Compartir</span> <span className="inline-block align-middle p-0.5 bg-gray-200 dark:bg-gray-700 rounded"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" /></svg></span> en la barra.</li>
                            <li>Desliza hacia arriba y selecciona <span className="font-bold">"Agregar a Inicio"</span>.</li>
                        </ol>
                    ) : (
                        <ol className="list-decimal list-inside space-y-1.5 ml-1">
                            <li>Toca los <span className="font-bold">3 puntos</span> (menú) del navegador.</li>
                            <li>Selecciona <span className="font-bold">"Agregar a la pantalla principal"</span> o "Instalar aplicación".</li>
                            <li>Confirma la instalación.</li>
                        </ol>
                    )}
                </div>
            )}
        </div>
    );
};
