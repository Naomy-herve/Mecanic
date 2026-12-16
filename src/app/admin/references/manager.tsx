"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Product = { id: string; sku: string; name: string };
type Reference = {
  id: string; reference: string; reference_type: "oem" | "alternative" | "superseded" | "manufacturer";
  manufacturer: string | null; status: "confirmed" | "to_verify" | "obsolete";
  source: string | null; verified_at: string | null;
};
const typeLabel: Record<Reference["reference_type"], string> = {
  oem: "OEM / constructeur", manufacturer: "Fabricant", alternative: "Alternative", superseded: "Remplacée / ancienne",
};
const statusLabel: Record<Reference["status"], string> = {
  confirmed: "Confirmée", to_verify: "À vérifier", obsolete: "Obsolète",
};

export default function ReferencesManager() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState("");
  const [items, setItems] = useState<Reference[]>([]);
  const [reference, setReference] = useState("");
  const [referenceType, setReferenceType] = useState<Reference["reference_type"]>("oem");
  const [manufacturer, setManufacturer] = useState("");
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [referenceSearch,setReferenceSearch]=useState("");
  const [referenceStatus,setReferenceStatus]=useState<"all"|"confirmed"|"to_verify"|"obsolete">("all");

  const loadProducts = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/products", { cache: "no-store" });
      const data = await response.json();
      if (response.status === 403) { window.location.href = "/compte"; return; }
      if (!response.ok) throw new Error(data.error || "Chargement des pièces impossible.");
      const list = (Array.isArray(data.products) ? data.products : []).filter((p: Product & { is_active?: boolean }) => p.is_active !== false);
      setProducts(list);
      setProductId(current => current && list.some((p: Product) => p.id === current) ? current : list[0]?.id || "");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chargement des pièces impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadReferences = useCallback(async (id: string) => {
    if (!id) { setItems([]); return; }
    try {
      const response = await fetch("/api/admin/references?productId=" + encodeURIComponent(id), { cache: "no-store" });
      const data = await response.json();
      if (response.status === 403) { window.location.href = "/compte"; return; }
      if (!response.ok) throw new Error(data.error || "Chargement des références impossible.");
      setItems(Array.isArray(data.references) ? data.references : []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chargement des références impossible.");
    }
  }, []);

  useEffect(() => { void loadProducts(); }, [loadProducts]);
  useEffect(() => { void loadReferences(productId); }, [loadReferences, productId]);
  const visibleItems=useMemo(()=>{const term=referenceSearch.trim().toLocaleLowerCase("fr");return items.filter(item=>(referenceStatus==="all"||item.status===referenceStatus)&&(!term||[item.reference,item.reference_type,item.manufacturer||"",item.source||""].some(value=>value.toLocaleLowerCase("fr").includes(term))));},[items,referenceSearch,referenceStatus]);

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !productId) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      const response = await fetch("/api/admin/references", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, reference, referenceType, manufacturer: manufacturer || null, source: source || null }),
      });
      const data = await response.json();
      if (response.status === 403) { window.location.href = "/compte"; return; }
      if (!response.ok) throw new Error(data.error || "Enregistrement impossible.");
      setReference(""); setManufacturer(""); setSource("");
      setSuccess("Référence ajoutée avec le statut « À vérifier ». Elle n'est pas encore utilisée par la recherche publique.");
      await loadReferences(productId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: Reference["status"]) {
    if (updatingId) return;
    setUpdatingId(id); setError(""); setSuccess("");
    try {
      const response = await fetch("/api/admin/references", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referenceId: id, status }),
      });
      const data = await response.json();
      if (response.status === 403) { window.location.href = "/compte"; return; }
      if (!response.ok) throw new Error(data.error || "Mise à jour impossible.");
      setSuccess("Statut de référence mis à jour.");
      await loadReferences(productId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Mise à jour impossible.");
    } finally {
      setUpdatingId("");
    }
  }

  return (
    <div style={{ maxWidth: 980, marginTop: 24 }}>
      {error && <p className="notice error" role="alert">{error}</p>}
      {success && <p className="notice" role="status">{success}</p>}
      <section className="form-card">
        <div className="field">
          <label htmlFor="reference-product">Pièce concernée</label>
          <select id="reference-product" value={productId} disabled={loading || saving} onChange={event => setProductId(event.target.value)}>
            <option value="">Choisir une pièce</option>
            {products.map(product => <option key={product.id} value={product.id}>{product.sku} — {product.name}</option>)}
          </select>
        </div>
        {!loading && !products.length && <p className="muted">Ajoutez d'abord une pièce réelle dans la gestion du catalogue.</p>}
        <form onSubmit={add}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="reference-value">Référence exacte</label>
              <input id="reference-value" value={reference} onChange={event => setReference(event.target.value)} required minLength={2} maxLength={120} placeholder="Saisir la référence sans l'inventer" />
            </div>
            <div className="field">
              <label htmlFor="reference-type">Type de référence</label>
              <select id="reference-type" value={referenceType} onChange={event => setReferenceType(event.target.value as Reference["reference_type"])}>
                <option value="oem">OEM / constructeur</option>
                <option value="manufacturer">Fabricant</option>
                <option value="alternative">Alternative</option>
                <option value="superseded">Remplacée / ancienne</option>
              </select>
            </div>
          </div>
          <div className="form-grid">
            <div className="field"><label htmlFor="reference-manufacturer">Fabricant (facultatif)</label><input id="reference-manufacturer" value={manufacturer} onChange={event => setManufacturer(event.target.value)} maxLength={120} placeholder="Nom du fabricant" /></div>
            <div className="field"><label htmlFor="reference-source">Source de vérification (facultatif)</label><input id="reference-source" value={source} onChange={event => setSource(event.target.value)} maxLength={300} placeholder="Catalogue, document ou fournisseur contrôlé" /></div>
          </div>
          <button className="btn btn-primary" disabled={!productId || !reference.trim() || saving || loading}>{saving ? "Enregistrement…" : "Ajouter pour vérification"}</button>
        </form>
      </section>

      <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",alignItems:"center"}}><h2 style={{ marginTop: 30 }}>Références enregistrées</h2><p className="muted">{visibleItems.length} résultat(s) sur {items.length}</p></div><section className="reference-toolbar" aria-label="Recherche et filtres des références"><label className="field"><span>Rechercher</span><input type="search" value={referenceSearch} onChange={e=>setReferenceSearch(e.target.value)} placeholder="Référence, fabricant ou source…"/></label><label className="field"><span>Statut</span><select value={referenceStatus} onChange={e=>setReferenceStatus(e.target.value as typeof referenceStatus)}><option value="all">Tous</option><option value="confirmed">Confirmées</option><option value="to_verify">À vérifier</option><option value="obsolete">Obsolètes</option></select></label></section>
      {loading ? <p className="muted" aria-live="polite">Chargement…</p> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Référence</th><th>Type</th><th>Fabricant</th><th>Source</th><th>Statut</th><th>Action</th></tr></thead>
            <tbody>{visibleItems.map(item => (
              <tr key={item.id}>
                <td>{item.reference}</td><td>{typeLabel[item.reference_type]}</td><td>{item.manufacturer || "—"}</td><td>{item.source || "—"}</td>
                <td>{statusLabel[item.status]}{item.verified_at ? <small className="muted"> · {new Date(item.verified_at).toLocaleDateString("fr-FR")}</small> : null}</td>
                <td>
                  <select aria-label={"Statut de " + item.reference} value={item.status} disabled={updatingId === item.id || saving} onChange={event => void updateStatus(item.id, event.target.value as Reference["status"])}>
                    <option value="to_verify">À vérifier</option><option value="confirmed">Confirmer</option><option value="obsolete">Obsolète</option>
                  </select>
                </td>
              </tr>
            ))}</tbody>
          </table>
          {!visibleItems.length && <p className="muted" style={{ padding: 18 }}>{items.length?"Aucune référence ne correspond aux filtres.":"Aucune référence enregistrée pour cette pièce."}</p>}
        </div>
      )}
      <style jsx>{`.reference-toolbar{display:grid;grid-template-columns:minmax(220px,2fr) minmax(160px,1fr);gap:12px;margin:12px 0 18px}.reference-toolbar .field{margin:0}@media(max-width:620px){.reference-toolbar{grid-template-columns:1fr}}`}</style>
    </div>
  );
}
