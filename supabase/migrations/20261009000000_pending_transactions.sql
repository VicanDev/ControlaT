-- ==============================================================================
-- Migración: Tabla pending_transactions (Bandeja de Entrada Inteligente)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.pending_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'PEN',
    description TEXT NOT NULL,
    type VARCHAR(20) NOT NULL DEFAULT 'EXPENSE', -- 'EXPENSE', 'INCOME', 'TRANSFER'
    suggested_category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    suggested_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    suggested_category_name TEXT,
    suggested_category_emoji TEXT,
    source_app TEXT NOT NULL DEFAULT 'Banco',
    raw_payload TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending', -- 'pending', 'confirmed', 'discarded'
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices de alto rendimiento
CREATE INDEX IF NOT EXISTS idx_pending_transactions_user_status ON public.pending_transactions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_pending_transactions_created_at ON public.pending_transactions(created_at DESC);

-- Habilitar RLS (Row Level Security)
ALTER TABLE public.pending_transactions ENABLE ROW LEVEL SECURITY;

-- Políticas de seguridad RLS (idempotentes)
DROP POLICY IF EXISTS "Users can view their own pending transactions" ON public.pending_transactions;
CREATE POLICY "Users can view their own pending transactions"
    ON public.pending_transactions
    FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own pending transactions" ON public.pending_transactions;
CREATE POLICY "Users can insert their own pending transactions"
    ON public.pending_transactions
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own pending transactions" ON public.pending_transactions;
CREATE POLICY "Users can update their own pending transactions"
    ON public.pending_transactions
    FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own pending transactions" ON public.pending_transactions;
CREATE POLICY "Users can delete their own pending transactions"
    ON public.pending_transactions
    FOR DELETE
    USING (auth.uid() = user_id);
