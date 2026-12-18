import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Clock3, Search } from 'lucide-react'
import { BLOG_CATEGORIES, BLOG_POSTS, type BlogPostMeta, blogCoverSrc } from '../data/blogPosts'
import { blogCmsService } from '../services/blogCmsService'
import { parseDateLocal } from '../utils/dateParser'
import { Footer } from '../components/layout/Footer'
import { toSafeJsonLd } from '../utils/structuredData'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 9
const PAGINATION_THRESHOLD = 12
const SITE_URL = 'https://controla-t.vercel.app'

function normalizeSearchValue(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
}

interface BlogProps {
  variant?: 'default' | 'next'
}

export default function Blog({ variant = 'default' }: BlogProps) {
  const isNext = variant === 'next'
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('Todas')
  const [currentPage, setCurrentPage] = useState(1)
  const [posts, setPosts] = useState<BlogPostMeta[]>(BLOG_POSTS)

  useEffect(() => {
    let isMounted = true
    blogCmsService.getPublicPosts().then((livePosts) => {
      if (isMounted && livePosts && livePosts.length > 0) {
        setPosts(livePosts)
      }
    })
    return () => {
      isMounted = false
    }
  }, [])

  const sortedPosts = useMemo(
    () =>
      [...posts].sort(
        (a, b) =>
          parseDateLocal(b.date).getTime() - parseDateLocal(a.date).getTime(),
      ),
    [posts],
  )

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>([['Todas', sortedPosts.length]])
    for (const category of BLOG_CATEGORIES) counts.set(category, 0)
    for (const post of sortedPosts) {
      counts.set(post.category, (counts.get(post.category) ?? 0) + 1)
    }
    return counts
  }, [sortedPosts])

  const categories = useMemo(() => {
    const available = BLOG_CATEGORIES.filter(
      (category) => (categoryCounts.get(category) ?? 0) > 0,
    )
    return ['Todas', ...available]
  }, [categoryCounts])

  const filteredPosts = useMemo(() => {
    const normalizedQuery = normalizeSearchValue(query)

    return sortedPosts.filter((post) => {
      const matchesCategory =
        selectedCategory === 'Todas' || post.category === selectedCategory
      const matchesQuery =
        normalizedQuery.length === 0 ||
        normalizeSearchValue(post.title).includes(normalizedQuery) ||
        normalizeSearchValue(post.description).includes(normalizedQuery)

      return matchesCategory && matchesQuery
    })
  }, [query, selectedCategory, sortedPosts])

  useEffect(() => {
    setCurrentPage(1)
  }, [query, selectedCategory])

  const shouldEnablePagination = filteredPosts.length > PAGINATION_THRESHOLD
  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / PAGE_SIZE))
  const paginatedPosts = useMemo(() => {
    if (!shouldEnablePagination) return filteredPosts
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredPosts.slice(start, start + PAGE_SIZE)
  }, [filteredPosts, currentPage, shouldEnablePagination])

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages)
  }, [currentPage, totalPages])

  const breadcrumbSchema = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Inicio',
          item: `${SITE_URL}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Blog',
          item: `${SITE_URL}/blog`,
        },
      ],
    }),
    [],
  )

  const itemListSchema = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Artículos de finanzas personales de ControlaT',
      numberOfItems: sortedPosts.length,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      itemListElement: sortedPosts.map((post, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${SITE_URL}/blog/${post.slug}`,
        name: post.title,
      })),
    }),
    [sortedPosts],
  )

  return (
    <div
      className={cn(
        'min-h-screen bg-zinc-50 dark:bg-slate-900 flex flex-col',
        isNext && 'min-h-[100dvh] bg-gray-50 dark:bg-slate-950',
      )}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toSafeJsonLd(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toSafeJsonLd(itemListSchema) }}
      />
      <header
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
            Volver al inicio
          </Link>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
            Blog – Finanzas personales
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Consejos para controlar gastos y ahorrar sin complicarte.
          </p>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 flex-1">
        <section
          className={cn(
            'rounded-2xl border border-zinc-200 dark:border-slate-700 bg-gradient-to-br from-white p-5 md:p-7 shadow-sm mb-8',
            isNext
              ? 'to-primary-50/60 dark:from-slate-900 dark:to-slate-900 dark:border-white/10'
              : 'to-emerald-50/60 dark:from-slate-800 dark:to-slate-800',
          )}
        >
          <div className="max-w-3xl">
            <p
              className={cn(
                'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold mb-3',
                isNext
                  ? 'bg-primary-100 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
              )}
            >
              Blog de ControlaT
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-zinc-900 dark:text-white">
              Guías claras para mejorar tus finanzas
            </h2>
            <p className="text-sm md:text-base text-zinc-600 dark:text-zinc-300 mt-2">
              Encuentra artículos prácticos sobre control de gastos, ahorro y decisiones financieras sin complicarte.
            </p>
          </div>

          <div className="mt-5 md:mt-6 grid gap-3">
            <label className="relative block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                type="search"
                placeholder="Buscar por tema o palabra clave..."
                className={cn(
                  'w-full rounded-xl border border-zinc-300 dark:border-slate-600 bg-white/90 dark:bg-slate-900/80 pl-9 pr-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2',
                  isNext ? 'focus:ring-primary-500/40' : 'focus:ring-emerald-500/40',
                )}
              />
            </label>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {categories.map((category) => {
                const isActive = category === selectedCategory
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={cn(
                      'whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors',
                      isActive
                        ? isNext
                          ? 'bg-primary-600 text-white border-primary-600'
                          : 'bg-emerald-600 text-white border-emerald-600'
                        : isNext
                          ? 'bg-white dark:bg-slate-900 text-zinc-600 dark:text-zinc-300 border-zinc-300 dark:border-slate-600 hover:border-primary-400'
                          : 'bg-white dark:bg-slate-900 text-zinc-600 dark:text-zinc-300 border-zinc-300 dark:border-slate-600 hover:border-emerald-400',
                    )}
                  >
                    {category}
                    <span className="ml-1.5 opacity-70">
                      ({categoryCounts.get(category) ?? 0})
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-500 dark:text-zinc-400">
          <p>
            {filteredPosts.length}{' '}
            {filteredPosts.length === 1 ? 'artículo encontrado' : 'artículos encontrados'}
          </p>
          {shouldEnablePagination && (
            <p>
              Página {currentPage} de {totalPages}
            </p>
          )}
        </div>

        {filteredPosts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 dark:border-slate-700 p-8 text-center text-zinc-500 dark:text-zinc-400">
            No encontramos artículos con ese filtro. Prueba con otra palabra.
          </div>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedPosts.map((post) => (
            <li key={post.slug}>
              <Link
                to={`/blog/${post.slug}`}
                className={cn(
                  'group overflow-hidden rounded-2xl bg-white dark:bg-slate-800 border border-zinc-200 dark:border-slate-700 transition-all hover:-translate-y-0.5 shadow-sm hover:shadow-lg h-full flex flex-col',
                  isNext
                    ? 'hover:border-primary-500 dark:hover:border-primary-500 hover:shadow-primary-500/10'
                    : 'hover:border-emerald-500 dark:hover:border-emerald-500 hover:shadow-emerald-500/10',
                )}
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-zinc-100 dark:bg-slate-700">
                  <img
                    src={blogCoverSrc(post)}
                    alt={post.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="p-4 md:p-5 min-w-0 flex-1 flex flex-col">
                  <span
                    className={cn(
                      'inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-semibold mb-3',
                      isNext
                        ? 'bg-primary-100 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
                    )}
                  >
                    {post.category}
                  </span>
                  <h2
                    className={cn(
                      'font-semibold text-zinc-900 dark:text-white transition-colors leading-snug',
                      isNext
                        ? 'group-hover:text-primary-600 dark:group-hover:text-primary-400'
                        : 'group-hover:text-emerald-600 dark:group-hover:text-emerald-400',
                    )}
                  >
                    {post.title}
                  </h2>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2 line-clamp-3">
                    {post.description}
                  </p>
                  <div className="mt-auto pt-4 flex items-center justify-between gap-3 text-xs text-zinc-400 dark:text-zinc-500">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays size={14} />
                      {parseDateLocal(post.date).toLocaleDateString('es', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 size={14} />
                      {post.readTime}
                    </span>
                  </div>
                </div>
              </Link>
            </li>
            ))}
          </ul>
        )}

        {shouldEnablePagination && (
          <div className="mt-8 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
              className={cn(
                'rounded-lg border border-zinc-300 dark:border-slate-600 px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors',
                isNext ? 'hover:border-primary-500' : 'hover:border-emerald-500',
              )}
            >
              Anterior
            </button>

            <span className="px-3 py-2 text-sm text-zinc-500 dark:text-zinc-400">
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
              disabled={currentPage === totalPages}
              className={cn(
                'rounded-lg border border-zinc-300 dark:border-slate-600 px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors',
                isNext ? 'hover:border-primary-500' : 'hover:border-emerald-500',
              )}
            >
              Siguiente
            </button>
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
