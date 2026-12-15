import { NextResponse } from "next/server";
import { z } from "zod";
import { db, query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const uuid = z.string().uuid();
const referenceType = z.enum(["oem", "alternative", "superseded", "manufacturer"]);
const statusSchema = z.enum(["confirmed", "to_verify", "obsolete"]);
const normalizeReference = (value: string) => value.trim().replace(/\\s+/g, "").toUpperCase();

export async function GET(req: Request) {
  if (!await requireAdmin()) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const productId = new URL(req.url).searchParams.get("productId");
  if (!productId || !uuid.safeParse(productId).success) return NextResponse.json({ error: "Identifiant de pièce invalide." }, { status: 400 });
  try {
    const result = await query(
      "SELECT id, product_id, reference, reference_type, manufacturer, status, source, verified_at, created_at FROM product_references WHERE product_id=$1 ORDER BY CASE status WHEN 'to_verify' THEN 0 WHEN 'confirmed' THEN 1 ELSE 2 END, reference",
      [productId]
    );
    return NextResponse.json({ references: result.rows });
  } catch {
    return NextResponse.json({ error: "Chargement des références impossible." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const actor = await requireAdmin();
  if (!actor) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  let client: import("pg").PoolClient | undefined;
  try {
    const data = z.object({
      productId: uuid,
      reference: z.string().trim().min(2).max(120),
      referenceType,
      manufacturer: z.string().trim().max(120).nullable().optional(),
      source: z.string().trim().max(300).nullable().optional(),
    }).parse(await req.json());
    const reference = normalizeReference(data.reference);
    if (reference.length < 2 || reference.length > 120) return NextResponse.json({ error: "Format de référence invalide." }, { status: 400 });
    client = await db.connect();
    await client.query("BEGIN");
    const product = await client.query("SELECT id, sku FROM products WHERE id=$1 AND is_active=true FOR SHARE", [data.productId]);
    if (!product.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Pièce active introuvable." }, { status: 404 });
    }
    const duplicate = await client.query(
      "SELECT pr.id, pr.reference, pr.reference_type, p.sku, p.name FROM product_references pr JOIN products p ON p.id=pr.product_id WHERE upper(regexp_replace(pr.reference, '[[:space:]]+', '', 'g'))=$1 AND pr.status <> 'obsolete' LIMIT 1",
      [reference]
    );
    if (duplicate.rowCount) {
      await client.query("ROLLBACK");
      const match = duplicate.rows[0];
      const message = match.sku === product.rows[0].sku
        ? "Cette référence est déjà enregistrée pour cette pièce."
        : "Doublon détecté : cette référence est déjà associée à une autre pièce (" + match.sku + " — " + match.name + ").";
      return NextResponse.json({ error: message, duplicate: match }, { status: 409 });
    }
    const inserted = await client.query(
      "INSERT INTO product_references(product_id, reference, reference_type, manufacturer, status, source) VALUES($1,$2,$3,$4,'to_verify',$5) RETURNING id, product_id, reference, reference_type, manufacturer, status, source, verified_at",
      [data.productId, reference, data.referenceType, data.manufacturer || null, data.source || null]
    );
    await client.query(
      "INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,after_data,reason) VALUES($1,'create','product_reference',$2,$3::jsonb,$4)",
      [actor.id, inserted.rows[0].id, JSON.stringify(inserted.rows[0]), "Ajout d'une référence constructeur ou équivalente"]
    );
    await client.query("COMMIT");
    return NextResponse.json({ reference: inserted.rows[0] }, { status: 201 });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Données de référence invalides." }, { status: 400 });
    if ((error as { code?: string }).code === "23505") return NextResponse.json({ error: "Cette référence existe déjà pour cette pièce." }, { status: 409 });
    return NextResponse.json({ error: "Enregistrement de la référence impossible." }, { status: 500 });
  } finally {
    client?.release();
  }
}

export async function PATCH(req: Request) {
  const actor = await requireAdmin();
  if (!actor) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  let client: import("pg").PoolClient | undefined;
  try {
    const data = z.object({ referenceId: uuid, status: statusSchema }).parse(await req.json());
    client = await db.connect();
    await client.query("BEGIN");
    const current = await client.query("SELECT * FROM product_references WHERE id=$1 FOR UPDATE", [data.referenceId]);
    if (!current.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Référence introuvable." }, { status: 404 });
    }
    const updated = await client.query(
      "UPDATE product_references SET status=$1, verified_by=CASE WHEN $1='confirmed' THEN $2 ELSE NULL END, verified_at=CASE WHEN $1='confirmed' THEN now() ELSE NULL END WHERE id=$3 RETURNING id, product_id, reference, reference_type, manufacturer, status, source, verified_at",
      [data.status, actor.id, data.referenceId]
    );
    await client.query(
      "INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,before_data,after_data,reason) VALUES($1,'update','product_reference',$2,$3::jsonb,$4::jsonb,$5)",
      [actor.id, data.referenceId, JSON.stringify(current.rows[0]), JSON.stringify(updated.rows[0]), "Validation ou changement de statut d'une référence"]
    );
    await client.query("COMMIT");
    return NextResponse.json({ reference: updated.rows[0] });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Données de validation invalides." }, { status: 400 });
    return NextResponse.json({ error: "Mise à jour de la référence impossible." }, { status: 500 });
  } finally {
    client?.release();
  }
}
