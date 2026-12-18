import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Card } from '../components/ui/Card'
import { cn } from '@/lib/utils'

const LEGAL_DOCS = {
    'terminos-condiciones': {
        title: 'Términos y Condiciones',
        file: '/legal/terminos-condiciones.md'
    },
    'politica-privacidad': {
        title: 'Política de Privacidad',
        file: '/legal/politica-privacidad.md'
    },
    'descargo-responsabilidad': {
        title: 'Descargo de Responsabilidad',
        file: '/legal/descargo-responsabilidad.md'
    },
    'politica-cookies': {
        title: 'Política de Cookies',
        file: '/legal/politica-cookies.md'
    },
    'aviso-legal': {
        title: 'Aviso Legal',
        file: '/legal/aviso-legal.md'
    }
}

interface LegalDocumentProps {
    variant?: 'default' | 'next'
}

export default function LegalDocument({ variant = 'default' }: LegalDocumentProps) {
    const isNext = variant === 'next'
    const { docId } = useParams<{ docId: string }>()
    const [content, setContent] = useState('')
    const [loading, setLoading] = useState(true)

    const doc = docId ? LEGAL_DOCS[docId as keyof typeof LEGAL_DOCS] : null

    useEffect(() => {
        if (!doc) {
            setLoading(false)
            return
        }

        fetch(doc.file)
            .then(res => res.text())
            .then(text => {
                setContent(text)
                setLoading(false)
            })
            .catch(err => {
                console.error('Error loading legal document:', err)
                setLoading(false)
            })
    }, [doc])

    if (!doc) {
        return (
            <div
                className={cn(
                    'min-h-screen flex items-center justify-center p-6',
                    isNext && 'min-h-[100dvh] bg-gray-50 dark:bg-slate-950',
                )}
            >
                <Card
                    className={cn(
                        'p-8 text-center max-w-md',
                        isNext &&
                            'rounded-3xl border border-gray-100 dark:border-white/5 bg-white dark:bg-slate-900 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)]',
                    )}
                >
                    <h1 className="text-2xl font-bold text-zinc-900 dark:text-white mb-4">
                        Documento no encontrado
                    </h1>
                    <p className="text-zinc-600 dark:text-zinc-400 mb-6">
                        El documento legal que buscas no existe.
                    </p>
                    <Link
                        to="/"
                        className={cn(
                            'inline-flex items-center gap-2',
                            isNext
                                ? 'text-primary-600 hover:text-primary-700 dark:text-primary-400'
                                : 'text-blue-600 hover:text-blue-700 dark:text-blue-400',
                        )}
                    >
                        <ArrowLeft size={16} />
                        Volver al inicio
                    </Link>
                </Card>
            </div>
        )
    }

    return (
        <div
            className={cn(
                'min-h-screen bg-zinc-50 dark:bg-slate-900',
                isNext && 'min-h-[100dvh] bg-gray-50 dark:bg-slate-950',
            )}
        >
            {/* Header */}
            <div
                className={cn(
                    'sticky top-0 z-10 bg-white dark:bg-slate-800 border-b border-zinc-200 dark:border-slate-700 shadow-sm',
                    isNext && 'dark:bg-slate-900 dark:border-white/10',
                )}
            >
                <div className="max-w-4xl mx-auto px-6 py-4">
                    <Link
                        to="/"
                        className={cn(
                            'inline-flex items-center gap-2 transition-colors mb-3',
                            isNext
                                ? 'text-gray-600 hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400'
                                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white',
                        )}
                    >
                        <ArrowLeft size={18} />
                        Volver
                    </Link>
                    <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
                        {doc.title}
                    </h1>
                </div>
            </div>

            {/* Content */}
            <div className="max-w-4xl mx-auto px-6 py-8">
                <Card
                    className={cn(
                        'p-8',
                        isNext &&
                            'rounded-3xl border border-gray-100 dark:border-white/5 bg-white dark:bg-slate-900 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)]',
                    )}
                >
                    {loading ? (
                        <div className="flex justify-center py-12">
                            <div
                                className={cn(
                                    'animate-spin rounded-full h-12 w-12 border-b-2',
                                    isNext ? 'border-primary-600' : 'border-blue-600',
                                )}
                            />
                        </div>
                    ) : (
                        <div className="prose prose-zinc dark:prose-invert max-w-none">
                            <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                    h1: ({ children }) => (
                                        <h1 className="text-3xl font-bold mt-8 mb-4 text-zinc-900 dark:text-white">
                                            {children}
                                        </h1>
                                    ),
                                    h2: ({ children }) => (
                                        <h2 className="text-2xl font-bold mt-6 mb-3 text-zinc-900 dark:text-white">
                                            {children}
                                        </h2>
                                    ),
                                    h3: ({ children }) => (
                                        <h3 className="text-xl font-semibold mt-4 mb-2 text-zinc-800 dark:text-zinc-200">
                                            {children}
                                        </h3>
                                    ),
                                    p: ({ children }) => (
                                        <p className="mb-4 text-zinc-700 dark:text-zinc-300 leading-relaxed">
                                            {children}
                                        </p>
                                    ),
                                    ul: ({ children }) => (
                                        <ul className="list-disc pl-6 mb-4 space-y-2 text-zinc-700 dark:text-zinc-300">
                                            {children}
                                        </ul>
                                    ),
                                    ol: ({ children }) => (
                                        <ol className="list-decimal pl-6 mb-4 space-y-2 text-zinc-700 dark:text-zinc-300">
                                            {children}
                                        </ol>
                                    ),
                                    strong: ({ children }) => (
                                        <strong className="font-semibold text-zinc-900 dark:text-white">
                                            {children}
                                        </strong>
                                    ),
                                    blockquote: ({ children }) => (
                                        <blockquote className="border-l-4 border-blue-500 pl-4 italic my-4 text-zinc-600 dark:text-zinc-400">
                                            {children}
                                        </blockquote>
                                    ),
                                    table: ({ children }) => (
                                        <div className="overflow-x-auto my-6">
                                            <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-700">
                                                {children}
                                            </table>
                                        </div>
                                    ),
                                    th: ({ children }) => (
                                        <th className="px-4 py-2 bg-zinc-100 dark:bg-zinc-800 text-left text-sm font-semibold text-zinc-900 dark:text-white">
                                            {children}
                                        </th>
                                    ),
                                    td: ({ children }) => (
                                        <td className="px-4 py-2 border-t border-zinc-200 dark:border-zinc-700 text-sm text-zinc-700 dark:text-zinc-300">
                                            {children}
                                        </td>
                                    ),
                                }}
                            >
                                {content}
                            </ReactMarkdown>
                        </div>
                    )}
                </Card>

                {/* Footer info */}
                <div className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    <p>Si tienes preguntas sobre este documento, contáctanos:</p>
                    <a
                        href="mailto:controlatapp@gmail.com"
                        className={cn(
                            'ml-1 transition-colors',
                            isNext
                                ? 'text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300'
                                : 'text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300',
                        )}
                    >
                        controlatapp@gmail.com
                    </a>
                </div>
            </div>
        </div>
    )
}
