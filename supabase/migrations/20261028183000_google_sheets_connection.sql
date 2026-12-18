-- ═══════════════════════════════════════════════════════════════════════
-- ControlaT — Tabla y Funciones para Integración Automática con Google Sheets
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.user_google_sheets_connections (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    google_email TEXT,
    spreadsheet_id TEXT NOT NULL,
    spreadsheet_url TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    access_token TEXT,
    token_expires_at TIMESTAMPTZ,
    is_syncing BOOLEAN DEFAULT true,
    last_synced_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- RLS
ALTER TABLE public.user_google_sheets_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Los usuarios pueden ver su propia conexión de Google Sheets" ON public.user_google_sheets_connections;
CREATE POLICY "Los usuarios pueden ver su propia conexión de Google Sheets"
    ON public.user_google_sheets_connections
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Los usuarios pueden actualizar su conexión" ON public.user_google_sheets_connections;
CREATE POLICY "Los usuarios pueden actualizar su conexión"
    ON public.user_google_sheets_connections
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Los usuarios pueden desconectar su conexión" ON public.user_google_sheets_connections;
CREATE POLICY "Los usuarios pueden desconectar su conexión"
    ON public.user_google_sheets_connections
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- RPC seguro para obtener el estado sin exponer el refresh_token al cliente
CREATE OR REPLACE FUNCTION public.get_google_sheets_connection_status()
RETURNS TABLE (
    is_connected BOOLEAN,
    google_email TEXT,
    spreadsheet_id TEXT,
    spreadsheet_url TEXT,
    is_syncing BOOLEAN,
    last_synced_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        true AS is_connected,
        c.google_email,
        c.spreadsheet_id,
        c.spreadsheet_url,
        c.is_syncing,
        c.last_synced_at
    FROM public.user_google_sheets_connections c
    WHERE c.user_id = auth.uid()
    LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_google_sheets_connection_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_google_sheets_connection_status() TO service_role;

-- RPC para desconectar
CREATE OR REPLACE FUNCTION public.disconnect_google_sheets()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    DELETE FROM public.user_google_sheets_connections
    WHERE user_id = auth.uid();
    RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.disconnect_google_sheets() TO authenticated;
GRANT EXECUTE ON FUNCTION public.disconnect_google_sheets() TO service_role;
