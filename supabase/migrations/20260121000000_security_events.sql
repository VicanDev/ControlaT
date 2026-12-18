-- Security Events Table for OWASP Compliance
-- Logs: Login failures, password changes, suspicious activities

CREATE TABLE IF NOT EXISTS public.security_events (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    user_id uuid REFERENCES auth.users,
    event_type text NOT NULL CHECK (event_type IN (
        'login_success',
        'login_failure', 
        'login_locked',
        'password_change',
        'password_reset_requested',
        'password_reset_completed',
        'account_deleted',
        'suspicious_activity',
        'token_refresh',
        'session_expired'
    )),
    severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')) DEFAULT 'low',
    ip_address inet,
    user_agent text,
    metadata jsonb,
    
    -- Performance indexes
    created_at_idx timestamp with time zone
);

-- Enable RLS
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

-- Users can only view their own security events
CREATE POLICY "Users can view own security events"
    ON public.security_events
    FOR SELECT
    USING (auth.uid() = user_id);

-- System/Auth hooks can insert events (anon key)
CREATE POLICY "System can insert security events"
    ON public.security_events
    FOR INSERT
    WITH CHECK (true);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_security_events_user_id ON public.security_events(user_id);
CREATE INDEX IF NOT EXISTS idx_security_events_created_at ON public.security_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_type ON public.security_events(event_type);

-- Auto-cleanup function (delete events older than 90 days)
CREATE OR REPLACE FUNCTION cleanup_old_security_events()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    DELETE FROM public.security_events
    WHERE created_at < NOW() - INTERVAL '90 days';
END;
$$;

-- Schedule cleanup (requires pg_cron extension - optional)
-- SELECT cron.schedule('cleanup-security-events', '0 2 * * *', 'SELECT cleanup_old_security_events()');

COMMENT ON TABLE public.security_events IS 'OWASP A09: Security Logging and Monitoring - Tracks authentication and critical security events';
