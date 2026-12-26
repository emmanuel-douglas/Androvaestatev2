import { neon } from "@neondatabase/serverless";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    const properties = await sql`
      SELECT
        id,
        landlord_id,
        title,
        category,
        property_type,
        listing_type,
        price,
        currency,
        district,
        location,
        description,
        bedrooms,
        bathrooms,
        size,
        image_1,
        image_2,
        amenities,
        extras,
        landmarks,
        featured,
        status,
        views,
        created_at,
        updated_at
      FROM properties
      WHERE featured = TRUE
      ORDER BY created_at DESC
      LIMIT 20
    `;

    return res.status(200).json({
      success: true,
      properties
    });

  } catch (error) {
    console.error("Featured API error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to load featured properties."
    });
  }
}