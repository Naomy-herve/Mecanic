import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const runtime = "nodejs";
const MAX_BYTES = 4 * 1024 * 1024;
function detectImage(bytes: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return "image/png";
  if (bytes.length >= 12 && bytes.toString("ascii",0,4) === "RIFF" && bytes.toString("ascii",8,12) === "WEBP") return "image/webp";
  return null;
}
export async function POST(req: Request) {
  const actor = await requireAdmin();
  if (!actor) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  let client: import("pg").PoolClient | undefined;
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Fichier image manquant." }, { status: 400 });
    if (file.size < 1 || file.size > MAX_BYTES) return NextResponse.json({ error: "Chaque image doit peser au maximum 4 Mo." }, { status: 413 });
    const bytes = Buffer.from(await file.arrayBuffer());
    const contentType = detectImage(bytes);
    if (!contentType) return NextResponse.json({ error: "Format refusé. Utilisez une vraie image JPEG, PNG ou WebP." }, { status: 415 });
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,160) || "photo-piece";
    client = await db.connect();
    await client.query("BEGIN");
    const inserted = await client.query(
      "INSERT INTO product_media_assets(file_name,content_type,file_size,sha256,content,status,uploaded_by) VALUES($1,$2,$3,$4,$5,'draft',$6) RETURNING id",
      [safeName,contentType,bytes.length,sha256,bytes,actor.id]
    );
    const id = inserted.rows[0].id as string;
    await client.query(
      "INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,after_data,reason) VALUES($1,'upload','product_media_asset',$2,$3::jsonb,$4)",
      [actor.id,id,JSON.stringify({fileName:safeName,contentType,fileSize:bytes.length,sha256}),"Téléversement d'une photo en brouillon avant publication"]
    );
    await client.query("COMMIT");
    return NextResponse.json({ id, imageUrl: "/api/media/" + id, previewUrl: "/api/admin/media/" + id + "/preview", fileName: safeName, fileSize: bytes.length }, { status: 201 });
  } catch {
    if (client) await client.query("ROLLBACK").catch(() => {});
    return NextResponse.json({ error: "Téléversement de la photo impossible." }, { status: 500 });
  } finally {
    client?.release();
  }
}
