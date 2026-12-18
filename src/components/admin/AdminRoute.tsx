import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useProfile } from '../../context/ProfileContext'
import { Loader2 } from 'lucide-react'

export default function AdminRoute() {
    const { user, loading: authLoading } = useAuth()
    const { profile, loading: profileLoading } = useProfile()

    if (authLoading || profileLoading || (user && !profile)) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-slate-950">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        )
    }

    // Admin status comes exclusively from the database (profile.is_admin).
    // No emails are hardcoded in the bundle to avoid information disclosure (OWASP A01).
    const isAdmin = profile?.is_admin === true
    if (!user || !isAdmin) {
        return <Navigate to="/vista-general" replace />
    }

    return <Outlet />
}
