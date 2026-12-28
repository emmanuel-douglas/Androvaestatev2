-- READ ONLY. Run each query separately in Neon and share the results. Nothing is changed.

-- 1. Which columns are required, and which have automatic values?
SELECT table_name, column_name, is_nullable, column_default, is_identity, character_maximum_length
FROM information_schema.columns WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- 2. Keys, unique rules, foreign keys and value checks
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS rule
FROM pg_constraint WHERE connamespace = 'public'::regnamespace
ORDER BY 1, 2;

-- 3. Words already used in your records
SELECT 'category' AS field, category AS value, count(*) FROM properties GROUP BY category
UNION ALL SELECT 'listing_type', listing_type, count(*) FROM properties GROUP BY listing_type
UNION ALL SELECT 'property status', status, count(*) FROM properties GROUP BY status
UNION ALL SELECT 'currency', currency, count(*) FROM properties GROUP BY currency
UNION ALL SELECT 'viewing status', status, count(*) FROM viewing_requests GROUP BY status
UNION ALL SELECT 'user role', role, count(*) FROM users GROUP BY role;

-- 4. Do existing owners use Clerk ids (they start with "user_")?
SELECT count(*) AS listings,
       count(*) FILTER (WHERE landlord_id LIKE 'user\_%') AS clerk_owned
FROM properties;
