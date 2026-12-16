"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Vehicle = {
  id: string;
  model: string;
  year_from: number | null;
  year_to: number | null;
  engine: string | null;
  generation: string | null;
  linked_products: number;
};
type Product = { id: string; sku: string; name: string; is_active: boolean };
type Compatibility = {
  product_id: string; vehicle_id: string; status: "to_verify" | "confirmed" | "incompatible";
  notes: string | null; source: string | null; confidence: number | null; verified_at: string | null;
  product_sku: string; product_name: string; model: string; year_from: number | null;
  year_to: number | null; engine: string | null; generation: string | null;
};

const statusLabel = (status: Compatibility["status"]) =>
  status === "confirmed" ? "Confirmée" : status === "incompatible" ? "Incompatible" : "À vérifier";

export default function AdminVehicles() {
  const [rows, setRows] = useState<Vehicle[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [compatibilities, setCompatibilities] = useState<Compatibility[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [vehicleSearch,setVehicleSearch]=useState("");
  const [compatSearch,setCompatSearch]=useState("");
  const [compatStatus,setCompatStatus]=useState<"all"|"confirmed"|"to_verify"|"incompatible">("all");

  const load = useCallback(async () => {
    setError("");
    try {
      const [vehicleResponse, productResponse, compatibilityResponse] = await Promise.all([
        fetch("/api/admin/vehicles", { cache: "no-store" }),
        fetch("/api/admin/products", { cache: "no-store" }),
        fetch("/api/admin/compatibility", { cache: "no-store" }),
      ]);
      if ([vehicleResponse, productResponse, compatibilityResponse].some(response => response.status === 403)) {
        window.location.href = "/compte";
        return;
      }
      const [vehicleData, productData, compatibilityData] = await Promise.all([
        vehicleResponse.json(), productResponse.json(), compatibilityResponse.json(),
      ]);
      if (!vehicleResponse.ok) throw new Error(vehicleData.error || "Chargement des véhicules impossible.");
      if (!productResponse.ok) throw new Error(productData.error || "Chargement des pièces impossible.");
      if (!compatibilityResponse.ok) throw new Error(compatibilityData.error || "Chargement des compatibilités impossible.");
      setRows(Array.isArray(vehicleData.vehicles) ? vehicleData.vehicles : []);
      setProducts(Array.isArray(productData.products) ? productData.products.filter((product: Product) => product.is_active) : []);
      setCompatibilities(Array.isArray(compatibilityData.compatibilities) ? compatibilityData.compatibilities : []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chargement des données impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  const visibleVehicles=useMemo(()=>{const term=vehicleSearch.trim().toLocaleLowerCase("fr");return rows.filter(v=>!term||[v.model,v.engine||"",v.generation||"",String(v.year_from||""),String(v.year_to||"")].some(value=>value.toLocaleLowerCase("fr").includes(term))).sort((a,b)=>a.model.localeCompare(b.model,"fr"));},[rows,vehicleSearch]);
  const visibleCompatibilities=useMemo(()=>{const term=compatSearch.trim().toLocaleLowerCase("fr");return compatibilities.filter(item=>(compatStatus==="all"||item.status===compatStatus)&&(!term||[item.product_sku,item.product_name,item.model,item.engine||"",item.generation||"",item.source||""].some(value=>value.toLocaleLowerCase("fr").includes(term))));},[compatibilities,compatSearch,compatStatus]);

  async function saveVehicle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const start = fields.get("yearFrom") ? Number(fields.get("yearFrom")) : null;
    const end = fields.get("yearTo") ? Number(fields.get("yearTo")) : null;

    setError("");
    setSuccess("");
    if (start !== null && end !== null && end < start) {
      setError("L'année de fin doit être égale ou postérieure à l'année de début.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        model: fields.get("model"), yearFrom: start, yearTo: end,
        engine: fields.get("engine"), generation: fields.get("generation"),
        productSku: fields.get("productSku"),
      };
      const response = await fetch("/api/admin/vehicles", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (response.status === 403) { window.location.href = "/compte"; return; }
      if (!response.ok) throw new Error(data.error || "Enregistrement impossible.");
      form.reset();
      setSuccess("Véhicule enregistré. Toute association créée depuis ce formulaire reste à vérifier.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function saveCompatibility(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const rawConfidence = String(fields.get("confidence") || "").trim();
      const payload = {
        productId: fields.get("productId"), vehicleId: fields.get("vehicleId"),
        status: fields.get("status"), notes: fields.get("notes") || null,
        source: fields.get("source") || null,
        confidence: rawConfidence ? Number(rawConfidence) : null,
      };
      const response = await fetch("/api/admin/compatibility", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (response.status === 403) { window.location.href = "/compte"; return; }
      if (!response.ok) throw new Error(data.error || "Enregistrement de la compatibilité impossible.");
      form.reset();
      setSuccess("Compatibilité enregistrée. Le statut a été actualisé.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page-shell">
      <div className="container">
        <div className="section-kicker">DONNÉES TECHNIQUES</div>
        <h1 className="page-title">Compatibilité véhicules</h1>
        <p className="muted">Gérez les véhicules Kia et contrôlez séparément la compatibilité de chaque pièce. Seules les associations confirmées sont utilisées comme compatibilités validées dans le catalogue.</p>
        {error && <p className="notice error" role="alert">{error}</p>}
        {success && <p className="notice" role="status">{success}</p>}

        <form className="form-card" onSubmit={saveVehicle} style={{ maxWidth: 700, margin: "25px 0" }}>
          <h2>Ajouter un véhicule Kia</h2>
          <div className="field">
            <label htmlFor="vehicle-model">Modèle Kia</label>
            <input id="vehicle-model" name="model" required minLength={2} maxLength={100} placeholder="Ex. Sportage" />
          </div>
          <div className="form-grid">
            <div className="field"><label htmlFor="vehicle-year-from">Année début</label><input id="vehicle-year-from" name="yearFrom" type="number" min="1950" max="2100" /></div>
            <div className="field"><label htmlFor="vehicle-year-to">Année fin</label><input id="vehicle-year-to" name="yearTo" type="number" min="1950" max="2100" /></div>
          </div>
          <div className="field"><label htmlFor="vehicle-engine">Motorisation</label><input id="vehicle-engine" name="engine" maxLength={100} placeholder="Ex. 1.6 T-GDi" /></div>
          <div className="field"><label htmlFor="vehicle-generation">Génération / précision</label><input id="vehicle-generation" name="generation" maxLength={100} placeholder="Ex. NQ5" /></div>
          <div className="field">
            <label htmlFor="vehicle-sku">SKU à associer (facultatif)</label>
            <input id="vehicle-sku" name="productSku" maxLength={64} />
            <small className="muted">Une association créée ici reçoit le statut « À vérifier » et ne sera pas présentée comme confirmée.</small>
          </div>
          <button className="btn btn-primary" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer le véhicule"}</button>
        </form>

        <section className="form-card" style={{ maxWidth: 820, margin: "25px 0" }}>
          <h2>Associer une pièce à un véhicule existant</h2>
          <p className="muted">Sélectionnez une pièce et une version précise. Indiquez le statut selon les informations réellement contrôlées.</p>
          <form onSubmit={saveCompatibility}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="compat-product">Pièce active</label>
                <select id="compat-product" name="productId" required defaultValue="">
                  <option value="" disabled>Choisir une pièce</option>
                  {products.map(product => <option key={product.id} value={product.id}>{product.sku} — {product.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="compat-vehicle">Véhicule / version</label>
                <select id="compat-vehicle" name="vehicleId" required defaultValue="">
                  <option value="" disabled>Choisir un véhicule</option>
                  {rows.map(vehicle => <option key={vehicle.id} value={vehicle.id}>{vehicle.model} · {vehicle.year_from ?? "?"}–{vehicle.year_to ?? "?"} · {vehicle.engine || "Moteur non précisé"} {vehicle.generation || ""}</option>)}
                </select>
              </div>
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="compat-status">Statut</label>
                <select id="compat-status" name="status" defaultValue="to_verify" required>
                  <option value="to_verify">À vérifier</option>
                  <option value="confirmed">Confirmée</option>
                  <option value="incompatible">Incompatible</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="compat-confidence">Niveau de confiance (facultatif, %)</label>
                <input id="compat-confidence" name="confidence" type="number" min="0" max="100" step="1" />
              </div>
            </div>
            <div className="field"><label htmlFor="compat-source">Source de vérification (facultatif)</label><input id="compat-source" name="source" maxLength={300} placeholder="Ex. documentation constructeur consultée" /></div>
            <div className="field"><label htmlFor="compat-notes">Notes (facultatif)</label><textarea id="compat-notes" name="notes" maxLength={1000} rows={3} placeholder="Précisions sur la version, le moteur ou la référence vérifiée" /></div>
            <button className="btn btn-primary" disabled={saving || !products.length || !rows.length}>{saving ? "Enregistrement…" : "Enregistrer la compatibilité"}</button>
          </form>
        </section>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div><h2>Compatibilités enregistrées</h2><p className="muted">{visibleCompatibilities.length} association(s) affichée(s) sur {compatibilities.length}</p></div>
          <button className="btn btn-outline" type="button" onClick={() => void load()} disabled={loading}>{loading ? "Chargement…" : "Actualiser"}</button>
        </div>
        <section className="vehicle-admin-toolbar" aria-label="Recherche et filtres des compatibilités"><label className="field"><span>Rechercher</span><input type="search" value={compatSearch} onChange={e=>setCompatSearch(e.target.value)} placeholder="SKU, pièce, modèle, moteur, source…"/></label><label className="field"><span>Statut</span><select value={compatStatus} onChange={e=>setCompatStatus(e.target.value as typeof compatStatus)}><option value="all">Tous</option><option value="confirmed">Confirmées</option><option value="to_verify">À vérifier</option><option value="incompatible">Incompatibles</option></select></label></section>
        {loading ? <p className="muted" aria-live="polite">Chargement des données…</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Pièce</th><th>Véhicule</th><th>Statut</th><th>Source</th><th>Confiance</th><th>Vérification</th></tr></thead>
              <tbody>{visibleCompatibilities.map((item, index) => (
                <tr key={item.product_id + item.vehicle_id + index}>
                  <td>{item.product_sku} — {item.product_name}</td>
                  <td>{item.model} · {item.year_from ?? "?"}–{item.year_to ?? "?"} · {item.engine || "Moteur non précisé"} {item.generation || ""}</td>
                  <td>{statusLabel(item.status)}</td>
                  <td>{item.source || "—"}</td>
                  <td>{item.confidence === null ? "—" : item.confidence + "%"}</td>
                  <td>{item.verified_at ? new Date(item.verified_at).toLocaleDateString("fr-FR") : "Non vérifiée"}</td>
                </tr>
              ))}</tbody>
            </table>
            {!visibleCompatibilities.length && <p className="muted" style={{ padding: 15 }}>{compatibilities.length?"Aucune association ne correspond aux filtres.":"Aucune association pièce/véhicule enregistrée."}</p>}
          </div>
        )}

        <h2 style={{ marginTop: 35 }}>Véhicules enregistrés</h2><section className="vehicle-admin-toolbar" aria-label="Recherche des véhicules"><label className="field"><span>Rechercher un véhicule</span><input type="search" value={vehicleSearch} onChange={e=>setVehicleSearch(e.target.value)} placeholder="Modèle, moteur, génération ou année…"/></label><p className="muted" aria-live="polite">{visibleVehicles.length} véhicule(s) affiché(s) sur {rows.length}</p></section><section className="vehicle-admin-toolbar" aria-label="Recherche des véhicules"><label className="field"><span>Rechercher un véhicule</span><input type="search" value={vehicleSearch} onChange={e=>setVehicleSearch(e.target.value)} placeholder="Modèle, moteur, génération ou année…"/></label><p className="muted" aria-live="polite">{visibleVehicles.length} véhicule(s) affiché(s) sur {rows.length}</p></section>
        {loading ? <p className="muted">Chargement des véhicules…</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Modèle</th><th>Années</th><th>Moteur</th><th>Génération</th><th>Pièces liées</th></tr></thead>
              <tbody>{visibleVehicles.map(vehicle => (
                <tr key={vehicle.id}>
                  <td>{vehicle.model}</td><td>{vehicle.year_from ?? "—"} – {vehicle.year_to ?? "—"}</td>
                  <td>{vehicle.engine || "—"}</td><td>{vehicle.generation || "—"}</td><td>{vehicle.linked_products}</td>
                </tr>
              ))}</tbody>
            </table>
            {!visibleVehicles.length && <p className="muted" style={{ padding: 15 }}>{rows.length?"Aucun véhicule ne correspond à la recherche.":"Aucun véhicule enregistré."}</p>}
          </div>
        )}
      </div>
      <style jsx>{`.vehicle-admin-toolbar{display:grid;grid-template-columns:minmax(220px,2fr) minmax(170px,1fr);gap:12px;margin:12px 0 18px;padding:14px;border:1px solid var(--border);border-radius:14px;background:var(--surface);align-items:end}.vehicle-admin-toolbar .field{margin:0}@media(max-width:640px){.vehicle-admin-toolbar{grid-template-columns:1fr}}`}</style>
    </main>
  );
}
