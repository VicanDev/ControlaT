-- =====================================================
-- SMART DEBT-TRANSACTION INTEGRATION
-- Migration: Add transaction linking and smart features
-- =====================================================

-- =====================================================
-- 1. UPDATE DEBTS TABLE
-- =====================================================

-- Add transaction linking
ALTER TABLE debts ADD COLUMN IF NOT EXISTS linked_transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL;

-- Add payment tracking
ALTER TABLE debts ADD COLUMN IF NOT EXISTS payment_history JSONB DEFAULT '[]'::jsonb;

-- Add interest features
ALTER TABLE debts ADD COLUMN IF NOT EXISTS interest_rate DECIMAL(5,2) DEFAULT 0 CHECK (interest_rate >= 0 AND interest_rate <= 100);
ALTER TABLE debts ADD COLUMN IF NOT EXISTS interest_type TEXT DEFAULT 'none' CHECK (interest_type IN ('none', 'simple', 'compound'));

-- Add ML prediction fields
ALTER TABLE debts ADD COLUMN IF NOT EXISTS predicted_payment_date DATE;
ALTER TABLE debts ADD COLUMN IF NOT EXISTS prediction_confidence INTEGER DEFAULT 0 CHECK (prediction_confidence >= 0 AND prediction_confidence <= 100);

-- Add reminder tracking
ALTER TABLE debts ADD COLUMN IF NOT EXISTS last_reminder_sent_at TIMESTAMPTZ;
ALTER TABLE debts ADD COLUMN IF NOT EXISTS reminder_count INTEGER DEFAULT 0;

-- Add contact scoring
ALTER TABLE debts ADD COLUMN IF NOT EXISTS contact_trust_score INTEGER DEFAULT 50 CHECK (contact_trust_score >= 0 AND contact_trust_score <= 100);

-- Add auto-transaction flag
ALTER TABLE debts ADD COLUMN IF NOT EXISTS auto_create_transaction BOOLEAN DEFAULT true;

-- =====================================================
-- 2. CREATE DEBT_PAYMENTS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS debt_payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    debt_id UUID NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
    amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
    payment_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    linked_transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,
    notes TEXT,
    payment_method TEXT, -- 'cash', 'transfer', 'card', etc.
    created_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id)
);

-- =====================================================
-- 3. CREATE INDEXES FOR PERFORMANCE
-- =====================================================

-- Debt lookups
CREATE INDEX IF NOT EXISTS idx_debts_linked_transaction ON debts(linked_transaction_id);
CREATE INDEX IF NOT EXISTS idx_debts_user_status ON debts(user_id, status);
CREATE INDEX IF NOT EXISTS idx_debts_due_date ON debts(due_date) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_debts_person ON debts(person);

-- Payment lookups
CREATE INDEX IF NOT EXISTS idx_debt_payments_debt_id ON debt_payments(debt_id);
CREATE INDEX IF NOT EXISTS idx_debt_payments_date ON debt_payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_debt_payments_transaction ON debt_payments(linked_transaction_id);

-- =====================================================
-- 4. CREATE HELPER FUNCTIONS
-- =====================================================

-- Function to calculate total with interest
CREATE OR REPLACE FUNCTION calculate_debt_total_with_interest(
    p_amount DECIMAL,
    p_interest_rate DECIMAL,
    p_interest_type TEXT,
    p_created_at TIMESTAMPTZ,
    p_due_date DATE
)
RETURNS DECIMAL AS $$
DECLARE
    days_elapsed INTEGER;
    years_elapsed DECIMAL;
    total DECIMAL;
BEGIN
    IF p_interest_type = 'none' OR p_interest_rate = 0 THEN
        RETURN p_amount;
    END IF;
    
    days_elapsed := EXTRACT(DAY FROM (p_due_date::TIMESTAMPTZ - p_created_at));
    years_elapsed := days_elapsed / 365.0;
    
    IF p_interest_type = 'simple' THEN
        -- Simple interest: P(1 + rt)
        total := p_amount * (1 + (p_interest_rate / 100) * years_elapsed);
    ELSIF p_interest_type = 'compound' THEN
        -- Compound interest (monthly): P(1 + r/12)^(12t)
        total := p_amount * POWER(1 + (p_interest_rate / 100 / 12), 12 * years_elapsed);
    ELSE
        total := p_amount;
    END IF;
    
    RETURN ROUND(total, 2);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to update contact trust score
CREATE OR REPLACE FUNCTION update_contact_trust_score(p_person TEXT, p_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
    total_debts INTEGER;
    paid_on_time INTEGER;
    paid_late INTEGER;
    never_paid INTEGER;
    trust_score INTEGER;
BEGIN
    -- Count debts for this person
    SELECT 
        COUNT(*),
        COUNT(*) FILTER (WHERE status = 'paid' AND (due_date IS NULL OR paid_at <= due_date)),
        COUNT(*) FILTER (WHERE status = 'paid' AND paid_at > due_date),
        COUNT(*) FILTER (WHERE status = 'pending' AND due_date < CURRENT_DATE)
    INTO total_debts, paid_on_time, paid_late, never_paid
    FROM debts
    WHERE person = p_person AND user_id = p_user_id;
    
    IF total_debts = 0 THEN
        RETURN 50; -- Neutral score for new contacts
    END IF;
    
    -- Calculate score (0-100)
    trust_score := 50 + 
        (paid_on_time * 10) - 
        (paid_late * 5) - 
        (never_paid * 15);
    
    -- Clamp to 0-100
    trust_score := GREATEST(0, LEAST(100, trust_score));
    
    RETURN trust_score;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 5. CREATE TRIGGER FOR AUTO-UPDATING TRUST SCORE
-- =====================================================

CREATE OR REPLACE FUNCTION trigger_update_trust_score()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'paid' OR (NEW.status = 'pending' AND OLD.status = 'paid') THEN
        NEW.contact_trust_score := update_contact_trust_score(NEW.person, NEW.user_id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_debt_trust_score
    BEFORE UPDATE ON debts
    FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION trigger_update_trust_score();

-- =====================================================
-- 6. RLS POLICIES FOR DEBT_PAYMENTS
-- =====================================================

ALTER TABLE debt_payments ENABLE ROW LEVEL SECURITY;

-- Users can view their own debt payments
CREATE POLICY "Users can view own debt payments"
    ON debt_payments FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM debts
            WHERE debts.id = debt_payments.debt_id
            AND debts.user_id = auth.uid()
        )
    );

-- Users can create payments for their debts
CREATE POLICY "Users can create own debt payments"
    ON debt_payments FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM debts
            WHERE debts.id = debt_payments.debt_id
            AND debts.user_id = auth.uid()
        )
    );

-- Users can update their own payments
CREATE POLICY "Users can update own debt payments"
    ON debt_payments FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM debts
            WHERE debts.id = debt_payments.debt_id
            AND debts.user_id = auth.uid()
        )
    );

-- Users can delete their own payments
CREATE POLICY "Users can delete own debt payments"
    ON debt_payments FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM debts
            WHERE debts.id = debt_payments.debt_id
            AND debts.user_id = auth.uid()
        )
    );

-- =====================================================
-- 7. ADD COMMENTS FOR DOCUMENTATION
-- =====================================================

COMMENT ON COLUMN debts.linked_transaction_id IS 'Transaction created when debt was initiated';
COMMENT ON COLUMN debts.payment_history IS 'JSONB array of payment events for quick access';
COMMENT ON COLUMN debts.interest_rate IS 'Annual interest rate percentage (0-100)';
COMMENT ON COLUMN debts.interest_type IS 'Type of interest calculation: none, simple, or compound';
COMMENT ON COLUMN debts.predicted_payment_date IS 'ML-predicted date when payment is expected';
COMMENT ON COLUMN debts.prediction_confidence IS 'Confidence score (0-100) for payment prediction';
COMMENT ON COLUMN debts.contact_trust_score IS 'Trust score (0-100) based on payment history';
COMMENT ON COLUMN debts.auto_create_transaction IS 'Whether to automatically create transaction when debt is created';

COMMENT ON TABLE debt_payments IS 'Individual payment records for debts, each linked to a transaction';
COMMENT ON FUNCTION calculate_debt_total_with_interest IS 'Calculate total debt amount including interest';
COMMENT ON FUNCTION update_contact_trust_score IS 'Calculate trust score for a contact based on payment history';
