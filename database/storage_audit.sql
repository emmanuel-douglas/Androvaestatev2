-- READ ONLY. Shows where existing photo and attachment files are stored. Changes nothing.
SELECT split_part(url, '/', 3) AS photo_host, count(*)
FROM (SELECT image_1 AS url FROM properties UNION ALL SELECT image_2 FROM properties) AS photos
WHERE url <> '' GROUP BY 1;

SELECT CASE WHEN attachment_url LIKE 'private/%' THEN 'private file key' ELSE split_part(attachment_url, '/', 3) END AS attachment_location,
       count(*)
FROM messages WHERE attachment_url <> '' GROUP BY 1;
