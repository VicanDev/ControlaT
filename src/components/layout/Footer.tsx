import { Link } from 'react-router-dom'
import { Shield } from 'lucide-react'
import { TrustBar } from '../landing/TrustBar'

export function Footer() {
    return (
        <footer className="bg-white dark:bg-slate-800 border-t border-zinc-200 dark:border-slate-700 mt-auto">
            <div className="max-w-7xl mx-auto px-6 py-6">
                {/* Main Content - Single Row */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-4">
                    {/* Left: Branding */}
                    <div className="flex-shrink-0">
                        <h3 className="font-bold text-zinc-900 dark:text-white text-lg mb-1">ControlaT</h3>
                        <p className="text-xs text-zinc-500 mb-3">Control Financiero Personal y de Pareja • Lima, Perú</p>
                    </div>

                    {/* Center: Legal Links */}
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                        <Link to="/blog" className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors">
                            Blog
                        </Link>
                        <Link to="/legal/terminos-condiciones" className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors">
                            Términos
                        </Link>
                        <Link to="/legal/politica-privacidad" className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors">
                            Privacidad
                        </Link>
                        <Link to="/legal/descargo-responsabilidad" className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors">
                            Descargo
                        </Link>
                        <Link to="/legal/politica-cookies" className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors">
                            Cookies
                        </Link>
                    </div>

                    {/* Right: Social Links */}
                    <div className="flex flex-col items-start md:items-end gap-2 text-sm">
                        <div className="flex items-center gap-3">
                            <a
                                href="https://wa.me/51977908954?text=Hola!%20Quisiera%20información%20sobre%20ControlaT"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-zinc-600 hover:text-green-600 dark:text-zinc-400 dark:hover:text-green-400 transition-colors"
                                aria-label="WhatsApp Business"
                            >
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                                </svg>
                            </a>
                            <a href="https://www.instagram.com/controlat_app/" target="_blank" rel="noopener noreferrer" className="text-zinc-600 hover:text-pink-600 dark:text-zinc-400 dark:hover:text-pink-400 transition-colors" aria-label="Instagram ControlaT">
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                                </svg>
                            </a>
                            <a href="https://www.facebook.com/profile.php?id=61583847091877" target="_blank" rel="noopener noreferrer" className="text-zinc-600 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400 transition-colors" aria-label="Facebook ControlaT">
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                                </svg>
                            </a>
                            <a href="https://www.tiktok.com/@controlat_app" target="_blank" rel="noopener noreferrer" className="text-zinc-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white transition-colors" aria-label="TikTok ControlaT">
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                                </svg>
                            </a>
                        </div>
                    </div>
                </div>

                {/* Divider */}
                <div className="border-t border-zinc-200 dark:border-slate-700 pt-4">
                    <div className="flex flex-col gap-3">
                        <TrustBar compact className="pb-2" />
                        <div className="flex flex-col md:flex-row justify-between items-center gap-3">
                            {/* Copyright */}
                            <p className="text-xs text-zinc-500">
                                © 2026 ControlaT - Desarrollado por VicanDev. Todos los derechos reservados.
                            </p>
                            <p className="text-xs text-zinc-500">
                                Tus datos están protegidos según nuestra{' '}
                                <Link to="/legal/politica-privacidad" className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium">
                                    Política de Privacidad
                                </Link>.
                            </p>
                        </div>
                        {/* Compact Disclaimer */}
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-md w-fit">
                            <Shield className="text-amber-600 dark:text-amber-400 flex-shrink-0" size={14} />
                            <p className="text-xs text-amber-800 dark:text-amber-200">
                                No somos asesores financieros
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </footer>
    )
}
