import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(500).nullable().optional(),
});

function databaseError(error: unknown, action: string) {
  const code = (error as { code?: string })?.code;
  if (code === "23505") {
    return NextResponse.json(
      { error: "Ce nom ou cette URL de catégorie existe déjà. Choisissez un autre nom ou slug." },
      { status: 409 }
    );
  }
  if (error instanceof z.ZodError) {
    return NextResponse.json(
      { error: "Vérifiez le nom (2 à 100 caractères), le slug (lettres minuscules, chiffres et tirets) et la description (500 caractères maximum)." },
      { status: 400 }
    );
  }
  return NextResponse.json({ error: action }, { status: 500 });
}

export async function GET() {
  if (!await requireAdmin()) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  try {
    const result = await query(
      "SELECT c.id,c.name,c.slug,c.description,count(p.id)::int AS product_count FROM categories c LEFT JOIN products p ON p.category_id=c.id GROUP BY c.id ORDER BY c.name"
    );
    return NextResponse.json({ categories: result.rows });
  } catch {
    return NextResponse.json({ error: "Chargement des catégories impossible." }, { status: 503 });
  }
}

export async function POST(req: Request) {
  if (!await requireAdmin()) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  try {
    const data = schema.parse(await req.json());
    const result = await query(
      "INSERT INTO categories(name,slug,description) VALUES($1,$2,$3) RETURNING id,name,slug,description",
      [data.name, data.slug, data.description || null]
    );
    return NextResponse.json({ category: result.rows[0] }, { status: 201 });
  } catch (error) {
    return databaseError(error, "Création de la catégorie impossible. Vérifiez les données et réessayez.");
  }
}

export async function PATCH(req: Request) {
  if (!await requireAdmin()) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  try {
    const body = await req.json();
    const id = z.uuid().parse(body.id);
    const data = schema.parse(body.category);
    const result = await query(
      "UPDATE categories SET name=$1,slug=$2,description=$3 WHERE id=$4 RETURNING id,name,slug,description",
      [data.name, data.slug, data.description || null, id]
    );
    if (!result.rowCount) {
      return NextResponse.json({ error: "Catégorie introuvable." }, { status: 404 });
    }
    return NextResponse.json({ category: result.rows[0] });
  } catch (error) {
    if (error instanceof z.ZodError && error.issues.some(issue => issue.path[0] === "id")) {
      return NextResponse.json({ error: "Identifiant de catégorie invalide." }, { status: 400 });
    }
    return databaseError(error, "Modification de la catégorie impossible. Vérifiez les données et réessayez.");
  }
}

export async function DELETE(req: Request) {
  if (!await requireAdmin()) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }
  try {
    const used = await query<{ count: string }>(
      "SELECT count(*)::text AS count FROM products WHERE category_id=$1",
      [id]
    );
    if (Number(used.rows[0]?.count || 0) > 0) {
      return NextResponse.json(
        { error: "Cette catégorie contient encore des pièces. Réaffectez-les avant de la supprimer." },
        { status: 409 }
      );
    }
    const result = await query("DELETE FROM categories WHERE id=$1 RETURNING id", [id]);
    if (!result.rowCount) {
      return NextResponse.json({ error: "Catégorie introuvable." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Suppression de la catégorie impossible." }, { status: 500 });
  }
}
