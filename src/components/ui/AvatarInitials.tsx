import { useState } from 'react'

// =====================================================
// AvatarInitials - Foto de perfil o inicial del nombre
// Sin uploads propios (Usa URL pública de Google OAuth / CDN)
// =====================================================

interface AvatarInitialsProps {
    name?: string | null
    email?: string | null
    avatarUrl?: string | null
    size?: 'sm' | 'md' | 'lg'
    className?: string
}

const sizes = {
    sm: 'w-8 h-8 text-sm',
    md: 'w-12 h-12 text-base',
    lg: 'w-32 h-32 text-5xl',
}

export function AvatarInitials({ name, email, avatarUrl, size = 'md', className = '' }: AvatarInitialsProps) {
    const [imgError, setImgError] = useState(false)
    const initial = (name?.trim() || email?.trim() || '?').charAt(0).toUpperCase()

    if (avatarUrl && !imgError) {
        return (
            <div
                className={`rounded-full overflow-hidden shadow-lg shrink-0 ${sizes[size]} ${className}`}
                aria-label={name || email || 'Avatar'}
            >
                <img
                    src={avatarUrl}
                    alt={name || email || 'Avatar'}
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover rounded-inherit"
                    loading="lazy"
                />
            </div>
        )
    }

    return (
        <div
            className={`rounded-full bg-gradient-to-br from-emerald-500 to-blue-600 flex items-center justify-center font-black text-white shadow-lg shrink-0 ${sizes[size]} ${className}`}
            aria-label={name || email || 'Avatar'}
        >
            {initial}
        </div>
    )
}
