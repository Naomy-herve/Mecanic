import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await requireAdmin()) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "Photo introuvable." }, { status: 404 });
  try {
    const result = await query<{ content_type: string; content: Buffer }>(
      "SELECT content_type,content FROM product_media_assets WHERE id=$1",
      [id]
    );
    const asset = result.rows[0];
    if (!asset) return NextResponse.json({ error: "Photo introuvable." }, { status: 404 });
    const body = Uint8Array.from(asset.content).buffer as ArrayBuffer;
    return new NextResponse(body, { headers: {
      "Content-Type": asset.content_type,
      "Content-Length": String(asset.content.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    }});
  } catch {
    return NextResponse.json({ error: "Prévisualisation impossible." }, { status: 500 });
  }
}
