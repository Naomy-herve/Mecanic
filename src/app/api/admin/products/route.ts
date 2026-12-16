import { NextResponse } from "next/server";
import { z } from "zod";
import { db, query } from "@/lib/db";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { releaseExpiredStockReservations } from "@/lib/inventory";

const uuidPattern = "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const imageUrlSchema = z.string().trim().min(1).max(2048).refine(value => {
  if (new RegExp("^/api/media/" + uuidPattern + "$", "i").test(value)) return true;
  try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:"; }
  catch { return false; }
}, "Utilisez une URL HTTP(S) ou une photo téléversée dans KIA PIÈCE.");
const schema = z.object({
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9-]+$/),
  description: z.string().max(5000).default(""),
  categoryId: z.string().uuid().nullable().optional(),
  price: z.coerce.number().finite().nonnegative(),
  currency: z.enum(["MGA", "EUR", "USD"]).default("MGA"),
  stockQuantity: z.coerce.number().int().nonnegative(),
  minimumStock: z.coerce.number().int().nonnegative().default(0),
  purchasePrice: z.preprocess(value => value === "" ? null : value, z.coerce.number().finite().nonnegative().nullable().optional()),
  taxRate: z.preprocess(value => value === "" ? null : value, z.coerce.number().min(0).max(100).nullable().optional()),
  warrantyMonths: z.preprocess(value => value === "" ? null : value, z.coerce.number().int().nonnegative().nullable().optional()),
  origin: z.string().trim().max(120).nullable().optional(),
  condition: z.enum(["new", "used", "refurbished"]).default("new"),
  imageUrl: imageUrlSchema,
  imageUrls: z.array(imageUrlSchema).min(1).max(10).optional(),
  manufacturer: z.string().trim().max(120).nullable().optional(),
  manufacturerPartNumber: z.string().trim().max(120).nullable().optional(),
  oemReference: z.string().trim().max(120).nullable().optional(),
});
class InvalidMediaError extends Error {}
class InvalidCategoryError extends Error {}
async function assertCategoryExists(client: import("pg").PoolClient, categoryId: string | null | undefined) {
  if (!categoryId) return;
  const result = await client.query("SELECT id FROM categories WHERE id=$1 LIMIT 1", [categoryId]);
  if (!result.rowCount) throw new InvalidCategoryError("La catégorie sélectionnée n'existe plus. Actualisez la liste des catégories puis réessayez.");
}
function mediaIds(images: string[]) {
  const ids = images.flatMap(url => {
    const match = url.match(/^\/api\/media\/([0-9a-f-]{36})$/i);
    return match ? [match[1]] : [];
  });
  if (new Set(ids).size !== ids.length) throw new InvalidMediaError("Une même photo ne peut pas être ajoutée plusieurs fois.");
  return ids;
}
async function attachManagedImages(client: import("pg").PoolClient, productId: string, images: string[]) {
  const ids = mediaIds(images);
  if (ids.length) {
    const found = await client.query(
      "SELECT id,status,product_id FROM product_media_assets WHERE id=ANY($1::uuid[]) FOR UPDATE",
      [ids]
    );
    if (found.rowCount !== ids.length || found.rows.some(row =>
      row.status !== "draft" && !(row.status === "published" && row.product_id === productId)
    )) throw new InvalidMediaError("Une photo téléversée n'est plus disponible. Rechargez-la avant d'enregistrer.");
  }
  await client.query(
    "UPDATE product_media_assets SET status='draft',product_id=NULL WHERE product_id=$1",
    [productId]
  );
  if (ids.length) {
    await client.query(
      "UPDATE product_media_assets SET status='published',product_id=$1 WHERE id=ANY($2::uuid[])",
      [productId, ids]
    );
  }
}

export async function GET() {
  if (!await requireStaff("seller","mechanic","storekeeper","accountant")) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  try {
    await releaseExpiredStockReservations();
    const result = await query("SELECT p.*,c.name AS category_name,COALESCE((SELECT json_agg(pi.image_url ORDER BY pi.sort_order,pi.created_at) FROM product_images pi WHERE pi.product_id=p.id),CASE WHEN p.image_url IS NOT NULL THEN json_build_array(p.image_url) ELSE '[]'::json END) AS gallery_images FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.created_at DESC LIMIT 200");
    return NextResponse.json({ products: result.rows });
  } catch {
    return NextResponse.json({ error: "Chargement des pièces impossible." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const actor = await requireAdmin();
  if (!actor) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  let client: import("pg").PoolClient | undefined;
  try {
    const data = schema.parse(await req.json());
    const images = data.imageUrls?.length ? data.imageUrls : [data.imageUrl];
    client = await db.connect();
    await client.query("BEGIN");
    await assertCategoryExists(client, data.categoryId);
    const inserted = await client.query(
      "INSERT INTO products(sku,name,slug,description,category_id,price,currency,stock_quantity,minimum_stock,purchase_price,tax_rate,warranty_months,origin,condition,image_url,manufacturer,manufacturer_part_number,oem_reference) VALUES($1,$2,$3,$4,$5,$6,$7,0,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id,sku,name,slug,stock_quantity",
      [data.sku,data.name,data.slug,data.description,data.categoryId || null,data.price,data.currency,data.minimumStock,data.purchasePrice ?? null,data.taxRate ?? null,data.warrantyMonths ?? null,data.origin || null,data.condition,images[0],data.manufacturer || null,data.manufacturerPartNumber || null,data.oemReference || null]
    );
    const product = inserted.rows[0];
    await attachManagedImages(client, product.id, images);
    for (const [index, imageUrl] of images.entries()) {
      await client.query("INSERT INTO product_images(product_id,image_url,sort_order,is_primary) VALUES($1,$2,$3,$4)", [product.id,imageUrl,index,index===0]);
    }
    if (data.stockQuantity > 0) {
      await client.query("UPDATE products SET stock_quantity=$1 WHERE id=$2", [data.stockQuantity, product.id]);
      await client.query(
        "INSERT INTO inventory_movements(product_id,movement_type,quantity,unit_cost,reason,created_by) VALUES($1,'receipt',$2,$3,$4,$5)",
        [product.id,data.stockQuantity,data.purchasePrice ?? null,"Stock initial enregistré à la création",actor.id]
      );
    }
    await client.query(
      "INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,after_data,reason) VALUES($1,'create','product',$2,$3::jsonb,$4)",
      [actor.id,product.id,JSON.stringify({...product,stock_quantity:data.stockQuantity,minimum_stock:data.minimumStock}),"Création de référence"]
    );
    await client.query("COMMIT");
    return NextResponse.json({ product: {...product,stock_quantity:data.stockQuantity} }, { status: 201 });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Données de pièce invalides." }, { status: 400 });
    if (error instanceof InvalidMediaError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof InvalidCategoryError) return NextResponse.json({ error: error.message }, { status: 400 });
    if ((error as { code?: string }).code === "23505") return NextResponse.json({ error: "Cette référence ou ce slug existe déjà." }, { status: 409 });
    if ((error as { code?: string }).code === "23503") return NextResponse.json({ error: "Une catégorie ou une donnée liée n’existe plus. Actualisez la page puis réessayez." }, { status: 400 });
    return NextResponse.json({ error: "Création de la pièce impossible." }, { status: 500 });
  } finally {
    client?.release();
  }
}

export async function PATCH(req: Request) {
  const actor = await requireAdmin();
  if (!actor) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  let client: import("pg").PoolClient | undefined;
  try {
    const body = await req.json();
    const id = z.uuid().parse(body.id);
    const data = schema.parse(body.product);
    const images = data.imageUrls?.length ? data.imageUrls : [data.imageUrl];
    client = await db.connect();
    await client.query("BEGIN");
    await assertCategoryExists(client, data.categoryId);
    const current = await client.query("SELECT id,stock_quantity FROM products WHERE id=$1 FOR UPDATE", [id]);
    if (!current.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Pièce introuvable." }, { status: 404 });
    }
    if (Number(current.rows[0].stock_quantity) !== data.stockQuantity) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Le stock ne se modifie pas depuis la fiche produit. Utilisez les mouvements de stock pour conserver l’historique." },
        { status: 409 }
      );
    }
    await attachManagedImages(client, id, images);
    const updated = await client.query(
      "UPDATE products SET sku=$1,name=$2,slug=$3,description=$4,category_id=$5,price=$6,currency=$7,minimum_stock=$8,purchase_price=$9,tax_rate=$10,warranty_months=$11,origin=$12,condition=$13,image_url=$14,manufacturer=$15,manufacturer_part_number=$16,oem_reference=$17,updated_at=now() WHERE id=$18 RETURNING id,sku,name,slug,stock_quantity",
      [data.sku,data.name,data.slug,data.description,data.categoryId || null,data.price,data.currency,data.minimumStock,data.purchasePrice ?? null,data.taxRate ?? null,data.warrantyMonths ?? null,data.origin || null,data.condition,images[0] || null,data.manufacturer || null,data.manufacturerPartNumber || null,data.oemReference || null,id]
    );
    await client.query("DELETE FROM product_images WHERE product_id=$1", [id]);
    for (const [index, imageUrl] of images.entries()) {
      await client.query("INSERT INTO product_images(product_id,image_url,sort_order,is_primary) VALUES($1,$2,$3,$4)", [id,imageUrl,index,index===0]);
    }
    await client.query(
      "INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,before_data,after_data,reason) VALUES($1,'update','product',$2,$3::jsonb,$4::jsonb,$5)",
      [actor.id,id,JSON.stringify(current.rows[0]),JSON.stringify({...updated.rows[0],minimum_stock:data.minimumStock}),"Modification de la fiche produit"]
    );
    await client.query("COMMIT");
    return NextResponse.json({ product: updated.rows[0] });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Données de pièce invalides." }, { status: 400 });
    if (error instanceof InvalidMediaError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof InvalidCategoryError) return NextResponse.json({ error: error.message }, { status: 400 });
    if ((error as { code?: string }).code === "23505") return NextResponse.json({ error: "Cette référence ou ce slug existe déjà." }, { status: 409 });
    if ((error as { code?: string }).code === "23503") return NextResponse.json({ error: "Une catégorie ou une donnée liée n’existe plus. Actualisez la page puis réessayez." }, { status: 400 });
    return NextResponse.json({ error: "Modification de la pièce impossible." }, { status: 500 });
  } finally {
    client?.release();
  }
}

export async function DELETE(req: Request) {
  const actor = await requireAdmin();
  if (!actor) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !z.uuid().safeParse(id).success) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  let client: import("pg").PoolClient | undefined;
  try {
    client = await db.connect();
    await client.query("BEGIN");
    const result = await client.query("UPDATE products SET is_active=false,updated_at=now() WHERE id=$1 AND is_active=true RETURNING id,sku,name", [id]);
    if (!result.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Pièce introuvable ou déjà masquée." }, { status: 404 });
    }
    await client.query(
      "INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,after_data,reason) VALUES($1,'deactivate','product',$2,$3::jsonb,$4)",
      [actor.id,id,JSON.stringify(result.rows[0]),"Référence masquée du catalogue"]
    );
    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch {
    if (client) await client.query("ROLLBACK").catch(() => {});
    return NextResponse.json({ error: "Masquage de la pièce impossible." }, { status: 500 });
  } finally {
    client?.release();
  }
}
