-- =====================================================
-- Add billing_month column to subscriptions table
-- For yearly subscriptions to specify the month of billing
-- =====================================================

-- Add billing_month column (optional, only for yearly subscriptions)
ALTER TABLE subscriptions 
ADD COLUMN IF NOT EXISTS billing_month INTEGER 
CHECK (billing_month >= 1 AND billing_month <= 12);

-- Add comment for documentation
COMMENT ON COLUMN subscriptions.billing_month IS 'Month of year for annual billing (1-12). NULL for monthly subscriptions.';

-- Create index for performance (if querying by billing_month)
CREATE INDEX IF NOT EXISTS idx_subscriptions_billing_month 
ON subscriptions(billing_month) 
WHERE billing_month IS NOT NULL;
