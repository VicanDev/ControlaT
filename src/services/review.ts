import { supabase } from './supabase';

const REVIEW_REQUESTED_KEY = 'controlat_review_requested';

// Umbrales para pedir reseña sin ser invasivos
const MIN_TRANSACTIONS_FOR_REVIEW = 20;
const MIN_DAYS_SINCE_SIGNUP = 14;

export const reviewService = {
    async triggerReviewIfNecessary(userId: string) {
        try {
            // 1. Check if we already requested review on this device
            const alreadyRequested = localStorage.getItem(REVIEW_REQUESTED_KEY);
            if (alreadyRequested) return;

            // 2. Count total transactions for this user
            const { count, error } = await supabase
                .from('transactions')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', userId);

            if (error) {
                // Log error but don't crash the transaction flow
                console.error('[ReviewService] Error counting transactions:', error);
                return;
            }

            // 3. Check profile age (days since signup)
            const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('created_at')
                .eq('id', userId)
                .maybeSingle();

            if (profileError) {
                console.error('[ReviewService] Error fetching profile for review:', profileError);
                return;
            }

            let daysSinceSignup = 0;
            if (profile?.created_at) {
                const createdAt = new Date(profile.created_at);
                const diffMs = Date.now() - createdAt.getTime();
                daysSinceSignup = Math.floor(diffMs / (1000 * 60 * 60 * 24));
            }

            // 4. Trigger review solo si:
            //    - tiene suficientes transacciones
            //    - han pasado al menos MIN_DAYS_SINCE_SIGNUP días desde que se registró
            if (
                (count ?? 0) >= MIN_TRANSACTIONS_FOR_REVIEW &&
                daysSinceSignup >= MIN_DAYS_SINCE_SIGNUP
            ) {
                // En la web/PWA el in-app review de Google Play no aplica (se gestiona nativamente en Kotlin en la app Android).
                // Marcamos la clave para no reintentar innecesariamente.
                localStorage.setItem(REVIEW_REQUESTED_KEY, 'true');
                console.info('[ReviewService] Review threshold reached on web platform.');
            }
        } catch (err) {
            // Never block the user flow for a failed review request
            console.warn('[ReviewService] Silent failure during review trigger:', err);
        }
    }
};
