-- Add Tax Columns to Transactions
ALTER TABLE public.transactions
ADD COLUMN IF NOT EXISTS document_type TEXT DEFAULT 'none' CHECK (document_type IN ('boleta', 'factura', 'recibo', 'none')),
ADD COLUMN IF NOT EXISTS document_number TEXT,
ADD COLUMN IF NOT EXISTS is_declared BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS document_url TEXT;

-- Index for faster filtering in Tax Center
CREATE INDEX IF NOT EXISTS idx_transactions_document_type ON public.transactions(document_type);
CREATE INDEX IF NOT EXISTS idx_transactions_is_declared ON public.transactions(is_declared);
