-- Favorites inherit the same audit timestamps as other customer records.
ALTER TABLE favorites ADD COLUMN updated_at TIMESTAMP NULL;
UPDATE favorites SET updated_at = created_at WHERE updated_at IS NULL;
ALTER TABLE favorites MODIFY COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Store the full normalized option key even when several extras are selected.
ALTER TABLE cart_items MODIFY COLUMN options_hash VARCHAR(300) NOT NULL;
