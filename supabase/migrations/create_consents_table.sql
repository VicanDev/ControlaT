-- Tabla para registrar consentimientos legales de usuarios
-- Cumple con requisitos de Ley 29733 (Perú) y GDPR

CREATE TABLE IF NOT EXISTS consents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Tipos de consentimiento
    terms_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    privacy_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    cookies_accepted BOOLEAN DEFAULT FALSE,
    marketing_accepted BOOLEAN DEFAULT FALSE,
    
    -- Versiones de documentos aceptados
    terms_version TEXT NOT NULL,
    privacy_version TEXT NOT NULL,
    disclaimer_version TEXT,
    
    -- Metadata de consentimiento
    ip_address INET,
    user_agent TEXT,
    consent_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Audit trail
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    revocation_reason TEXT,
    
    -- Constrain: usuario solo debe tener un consentimiento activo
    UNIQUE(user_id, terms_version, privacy_version)
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_consents_user_id ON consents(user_id);
CREATE INDEX IF NOT EXISTS idx_consents_timestamp ON consents(consent_timestamp DESC);

-- RLS (Row Level Security)
ALTER TABLE consents ENABLE ROW LEVEL SECURITY;

-- Policy: Usuarios solo pueden ver sus propios consentimientos
CREATE POLICY "Users can view own consents"
    ON consents
    FOR SELECT
    USING (auth.uid() = user_id);

-- Policy: Sistema puede insertar consentimientos
CREATE POLICY "System can insert consents"
    ON consents
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Policy: Usuarios pueden actualizar sus propios consentimientos (ej: revocar)
CREATE POLICY "Users can update own consents"
    ON consents
    FOR UPDATE
    USING (auth.uid() = user_id);

-- Función para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_consents_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_consents_timestamp
    BEFORE UPDATE ON consents
    FOR EACH ROW
    EXECUTE FUNCTION update_consents_updated_at();

-- Comentarios para documentación
COMMENT ON TABLE consents IS 'Registro de consentimientos legales para cumplimiento de Ley 29733 y GDPR';
COMMENT ON COLUMN consents.terms_accepted IS 'Usuario aceptó Términos y Condiciones';
COMMENT ON COLUMN consents.privacy_accepted IS 'Usuario aceptó Política de Privacidad';
COMMENT ON COLUMN consents.cookies_accepted IS 'Usuario aceptó uso de cookies no esenciales';
COMMENT ON COLUMN consents.marketing_accepted IS 'Usuario aceptó comunicaciones de marketing';
COMMENT ON COLUMN consents.terms_version IS 'Versión de T&C aceptada (ej: 1.0)';
COMMENT ON COLUMN consents.privacy_version IS 'Versión de Política de Privacidad aceptada';
COMMENT ON COLUMN consents.ip_address IS 'Dirección IP desde donde se dio consentimiento';
COMMENT ON COLUMN consents.user_agent IS 'User Agent del navegador';
COMMENT ON COLUMN consents.consent_timestamp IS 'Fecha y hora exacta del consentimiento';
COMMENT ON COLUMN consents.revoked_at IS 'Fecha de revocación del consentimiento (si aplica)';
