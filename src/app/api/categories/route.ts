import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  try {
    const result = await query(
      "SELECT id,name,slug,description FROM categories ORDER BY name"
    );
    return NextResponse.json({ categories: result.rows });
  } catch {
    // Do not turn a database failure into an apparently valid empty catalogue.
    return NextResponse.json(
      { error: "Chargement des catégories indisponible." },
      { status: 503 }
    );
  }
}
