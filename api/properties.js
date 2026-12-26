import { neon } from "@neondatabase/serverless";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    const properties = await sql`
      SELECT
        id,
        title,
        category,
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
        created_at
      FROM properties
      ORDER BY created_at DESC
      LIMIT 50
    `;

    return res.status(200).json({
      success: true,
      properties
    });

  } catch (error) {
    console.error("Properties API error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to load properties."
    });
  }
}
