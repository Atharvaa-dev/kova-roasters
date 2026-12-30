-- The first request can lock a slot even when it has no bookings yet.
CREATE TABLE reservation_slot_locks (
    starts_at DATETIME NOT NULL PRIMARY KEY,
    revision BIGINT NOT NULL
) ENGINE=InnoDB;

ALTER TABLE reservations ADD COLUMN table_code VARCHAR(8);

-- Older storefronts put the preferred table at the beginning of the notes.
UPDATE reservations SET table_code = UPPER(SUBSTRING(notes, 18, 2))
WHERE notes REGEXP '^Preferred table: T[1-8] [(]';
