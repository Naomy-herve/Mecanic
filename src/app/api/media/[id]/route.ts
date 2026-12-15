import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new NextResponse(null, { status: 404 });
  try {
    const result = await query<{ content_type: string; content: Buffer; sha256: string }>(
      "SELECT media.content_type,media.content,media.sha256 FROM product_media_assets media JOIN products p ON p.id=media.product_id WHERE media.id=$1 AND media.status='published' AND p.is_active=true",
      [id]
    );
    const asset = result.rows[0];
    if (!asset) return new NextResponse(null, { status: 404 });
    const body = Uint8Array.from(asset.content).buffer as ArrayBuffer;
    return new NextResponse(body, { headers: {
      "Content-Type": asset.content_type,
      "Content-Length": String(asset.content.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "ETag": '"' + asset.sha256 + '"',
      "X-Content-Type-Options": "nosniff",
    }});
  } catch {
    return new NextResponse(null, { status: 500 });
  }
}
