-- Add 'unit' column to shopping_items table
ALTER TABLE shopping_items 
ADD COLUMN unit text DEFAULT 'un';

-- Update existing rows (optional, but good for consistency)
UPDATE shopping_items SET unit = 'un' WHERE unit IS NULL;
