import { NextResponse } from "next/server";
import { z } from "zod";
import { db, query } from "@/lib/db";
import { requireStaff } from "@/lib/auth";

const schema = z.object({
  productId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  status: z.enum(["to_verify", "confirmed", "incompatible"]),
  notes: z.string().trim().max(1000).nullable().optional(),
  source: z.string().trim().max(300).nullable().optional(),
  confidence: z.preprocess(value => value === "" || value === null || value === undefined ? null : value, z.coerce.number().min(0).max(100).nullable()).optional(),
});

export async function GET() {
  if (!await requireStaff("mechanic", "seller")) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  try {
    const result = await query(
      `SELECT pc.product_id, pc.vehicle_id, pc.status, pc.notes, pc.source, pc.confidence,
              pc.verified_at, p.sku AS product_sku, p.name AS product_name,
              v.make, v.model, v.year_from, v.year_to, v.engine, v.generation
       FROM product_compatibility pc
       JOIN products p ON p.id = pc.product_id
       JOIN vehicles v ON v.id = pc.vehicle_id
       ORDER BY p.name, v.model, v.year_from NULLS FIRST`
    );
    return NextResponse.json({ compatibilities: result.rows });
  } catch {
    return NextResponse.json({ error: "Chargement des compatibilités impossible." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const actor = await requireStaff("mechanic", "seller");
  if (!actor) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  let client: import("pg").PoolClient | undefined;
  try {
    const data = schema.parse(await req.json());
    client = await db.connect();
    await client.query("BEGIN");
    const product = await client.query("SELECT id FROM products WHERE id=$1 AND is_active=true", [data.productId]);
    const vehicle = await client.query("SELECT id FROM vehicles WHERE id=$1", [data.vehicleId]);
    if (!product.rowCount || !vehicle.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "La pièce active ou le véhicule sélectionné est introuvable." }, { status: 404 });
    }
    const verified = data.status !== "to_verify";
    const result = await client.query(
      `INSERT INTO product_compatibility(product_id, vehicle_id, status, notes, source, confidence, verified_by, verified_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,CASE WHEN $8 THEN now() ELSE NULL END)
       ON CONFLICT(product_id, vehicle_id) DO UPDATE SET
         status=EXCLUDED.status, notes=EXCLUDED.notes, source=EXCLUDED.source,
         confidence=EXCLUDED.confidence, verified_by=EXCLUDED.verified_by,
         verified_at=EXCLUDED.verified_at
       RETURNING product_id, vehicle_id, status, notes, source, confidence, verified_at`,
      [data.productId, data.vehicleId, data.status, data.notes || null, data.source || null, data.confidence ?? null, verified ? actor.id : null, verified]
    );
    await client.query(
      "INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,after_data,reason) VALUES($1,'update','product_compatibility',$2,$3::jsonb,$4)",
      [actor.id, data.productId, JSON.stringify(result.rows[0]), "Mise à jour de compatibilité pièce/véhicule"]
    );
    await client.query("COMMIT");
    return NextResponse.json({ compatibility: result.rows[0] }, { status: 200 });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Données de compatibilité invalides." }, { status: 400 });
    return NextResponse.json({ error: "Enregistrement de la compatibilité impossible." }, { status: 500 });
  } finally {
    client?.release();
  }
}
