"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Category = { id: string; name: string; slug: string; description: string | null; product_count: number };

function makeSlug(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export default function AdminCategories() {
  const [rows, setRows] = useState<Category[]>([]);
  const [editing, setEditing] = useState<Category | null>(null);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"name" | "products">("name");
  const visibleRows = useMemo(() => { const term=search.trim().toLocaleLowerCase("fr"); return rows.filter(item=>!term||[item.name,item.slug,item.description||""].some(value=>value.toLocaleLowerCase("fr").includes(term))).sort((a,b)=>sort==="name"?a.name.localeCompare(b.name,"fr"):b.product_count-a.product_count); },[rows,search,sort]);

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/admin/categories", { cache: "no-store" });
      const data = await response.json();
      if (response.status === 403) { window.location.href = "/compte"; return; }
      if (!response.ok) throw new Error(data.error || "Chargement des catégories impossible.");
      setRows(Array.isArray(data.categories) ? data.categories : []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chargement des catégories impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError(""); setOk("");
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get("name") || "").trim();
    const typedSlug = String(values.get("slug") || "").trim();
    if (/^https?:\/\//i.test(typedSlug)) {
      setError("Vous avez saisi une URL dans le champ « Identifiant URL ». Ce champ attend un texte comme « alternateur-sans-balais », pas une adresse de photo. Pour enregistrer une photo et les caractéristiques techniques, ouvrez « Produits & inventaire » et créez ou modifiez la fiche de la pièce.");
      setSaving(false);
      return;
    }
    const slug = typedSlug ? makeSlug(typedSlug) : makeSlug(name);
    if (slug.length < 2 || slug.length > 100) {
      setError("Identifiant URL invalide. Utilisez au moins 2 caractères : lettres, chiffres et tirets.");
      setSaving(false);
      return;
    }
    const category = { name, slug, description: String(values.get("description") || "").trim() };
    try {
      const response = await fetch("/api/admin/categories", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { id: editing.id, category } : category),
      });
      const data = await response.json();
      if (response.status === 403) { window.location.href = "/compte"; return; }
      if (!response.ok) throw new Error(data.error || "Enregistrement impossible.");
      setOk(editing ? "Catégorie modifiée." : "Catégorie créée.");
      setEditing(null);
      form.reset();
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (deletingId || !window.confirm("Supprimer cette catégorie ? Les catégories contenant des pièces ne peuvent pas être supprimées.")) return;
    setDeletingId(id); setError(""); setOk("");
    try {
      const response = await fetch("/api/admin/categories?id=" + encodeURIComponent(id), { method: "DELETE" });
      const data = await response.json();
      if (response.status === 403) { window.location.href = "/compte"; return; }
      if (!response.ok) throw new Error(data.error || "Suppression impossible.");
      setOk("Catégorie supprimée.");
      if (editing?.id === id) setEditing(null);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Suppression impossible.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="page-shell"><div className="container">
      <div className="section-kicker">GESTION DU CATALOGUE</div>
      <h1 className="page-title">Catégories</h1>
      <p className="muted">Créez et organisez les familles de pièces affichées dans la boutique.</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      {ok && <p className="notice" role="status">{ok}</p>}
      <form className="form-card" onSubmit={save} style={{ maxWidth: 720, margin: "25px 0" }}>
        <h2>{editing ? "Modifier la catégorie" : "Ajouter une catégorie"}</h2>
        <div className="form-grid">
          <div className="field"><label htmlFor="category-name">Nom</label><input id="category-name" name="name" key={editing?.id || "new"} defaultValue={editing?.name || ""} required minLength={2} maxLength={100} /></div>
          <div className="field"><label htmlFor="category-slug">Identifiant URL (slug)</label><input id="category-slug" name="slug" key={(editing?.id || "new") + "-slug"} defaultValue={editing?.slug || ""} maxLength={100} placeholder="ex. alternateur-sans-balais" aria-describedby="category-slug-help" /><small id="category-slug-help" className="muted">Laissez vide pour le générer depuis le nom. Lettres, chiffres et tirets uniquement. Ne collez pas de lien de photo ici.</small></div>
        </div>
        <div className="field"><label htmlFor="category-description">Description de la catégorie</label><textarea id="category-description" name="description" key={(editing?.id || "new") + "-description"} defaultValue={editing?.description || ""} maxLength={500} aria-describedby="category-description-help" /><small id="category-description-help" className="muted">Décrivez la famille de pièces en 500 caractères maximum. Les caractéristiques, références et photos d’un alternateur précis doivent être ajoutées dans sa fiche « Produits & inventaire ».</small></div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn-primary" disabled={saving}>{saving ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Créer la catégorie"}</button>
          {editing && <button type="button" className="btn btn-outline" disabled={saving} onClick={() => setEditing(null)}>Annuler</button>}
        </div>
      </form>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, margin: "22px 0" }}>
        <h2>Catégories enregistrées</h2>
        <button className="btn btn-outline" type="button" onClick={() => void load()} disabled={loading || saving || deletingId !== null}>Actualiser</button>
      </div>
      <section style={{display:"grid",gridTemplateColumns:"minmax(220px,2fr) minmax(170px,1fr)",gap:12,margin:"12px 0 18px"}} aria-label="Recherche et classement des catégories"><label className="field"><span>Rechercher</span><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Nom, slug ou description…"/></label><label className="field"><span>Classer par</span><select value={sort} onChange={event=>setSort(event.target.value as typeof sort)}><option value="name">Nom A à Z</option><option value="products">Plus de pièces liées</option></select></label></section><p className="muted" aria-live="polite">{visibleRows.length} catégorie(s) affichée(s) sur {rows.length}</p>
      {loading ? <p className="muted" aria-live="polite">Chargement des catégories…</p> : (
        <div className="table-wrap"><table><thead><tr><th>Nom</th><th>URL</th><th>Pièces liées</th><th>Actions</th></tr></thead>
          <tbody>{visibleRows.map((category) => <tr key={category.id}>
            <td>{category.name}</td><td>{category.slug}</td><td>{category.product_count}</td>
            <td><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="btn btn-outline" type="button" disabled={saving || deletingId !== null} onClick={() => { setEditing(category); setOk(""); setError(""); }}>Modifier</button>
              <button className="btn btn-outline" type="button" disabled={saving || deletingId !== null} onClick={() => void remove(category.id)}>{deletingId === category.id ? "Suppression…" : "Supprimer"}</button>
            </div></td>
          </tr>)}</tbody>
        </table>{!visibleRows.length && <p className="muted" style={{ padding: 15 }}>{rows.length?"Aucune catégorie ne correspond à la recherche.":"Aucune catégorie enregistrée."}</p>}</div>
      )}
    <style jsx>{`@media(max-width:620px){section[aria-label="Recherche et classement des catégories"]{grid-template-columns:1fr!important}}`}</style></div></main>
  );
}
