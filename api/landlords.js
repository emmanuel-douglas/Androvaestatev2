import { neon } from "@neondatabase/serverless";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    const landlords = await sql`
      SELECT
        id,
        name,
        verified,
        created_at
      FROM users
      WHERE LOWER(role::text) = 'landlord'
      ORDER BY created_at DESC
      LIMIT 50
    `;

    return res.status(200).json({
      success: true,
      landlords
    });

  } catch (error) {
    console.error("Landlords API error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to load landlords."
    });
  }
}