"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: string;
  total: string;
  currency: string;
  created_at: string;
};

const statuses = [
  ["pending", "En attente"],
  ["confirmed", "Confirmée"],
  ["processing", "En préparation"],
  ["shipped", "Expédiée"],
  ["delivered", "Livrée"],
  ["cancelled", "Annulée"],
] as const;
const PAGE_SIZE = 12;

export default function AdminOrders() {
  const [rows, setRows] = useState<Order[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState<"newest" | "oldest" | "amount">("newest");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/admin/orders", { cache: "no-store" });
      const data = await response.json();
      if (response.status === 403) {
        window.location.href = "/compte";
        return;
      }
      if (!response.ok) throw new Error(data.error || "Chargement des commandes impossible.");
      setRows(Array.isArray(data.orders) ? data.orders : []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chargement des commandes impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("fr");
    return rows.filter(order => {
      const matchesSearch = !term || [order.order_number, order.customer_name, order.customer_email, order.customer_phone]
        .some(value => (value || "").toLocaleLowerCase("fr").includes(term));
      return matchesSearch && (statusFilter === "all" || order.status === statusFilter);
    }).sort((a,b) => sort === "oldest"
      ? new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      : sort === "amount"
        ? Number(b.total) - Number(a.total)
        : new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [rows, search, statusFilter, sort]);

  useEffect(() => { setPage(1); }, [search, statusFilter, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function change(id: string, status: string) {
    const previous = rows.find((row) => row.id === id);
    if (!previous || previous.status === status) return;
    setUpdating(id);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Modification impossible.");
      await load();
      setSuccess("Statut de la commande " + previous.order_number + " mis à jour.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Modification impossible.");
    } finally {
      setUpdating(null);
    }
  }

  return (
    <main className="page-shell">
      <div className="container">
        <div className="section-kicker">SUIVI COMMERCIAL</div>
        <h1 className="page-title">Commandes</h1>
        <p className="muted">Suivez les demandes et actualisez leur statut selon leur progression réelle.</p>
        {error && <p className="notice error" role="alert">{error}</p>}
        {success && <p className="notice" role="status">{success}</p>}
        <section className="orders-toolbar" aria-label="Recherche et filtres des commandes">
          <label className="field orders-search"><span>Rechercher une commande</span><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="N° commande, client, e-mail, téléphone…" /></label>
          <label className="field"><span>Statut</span><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="all">Tous les statuts</option>{statuses.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
          <label className="field"><span>Classement</span><select value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="newest">Plus récentes</option><option value="oldest">Plus anciennes</option><option value="amount">Montant décroissant</option></select></label>
          <button className="btn btn-outline orders-refresh" type="button" onClick={() => void load()} disabled={loading || updating !== null}>Actualiser</button>
        </section>
        <div className="orders-summary" aria-live="polite"><strong>{filtered.length}</strong> commande{filtered.length===1?"":"s"} correspondante{filtered.length===1?"":"s"} sur {rows.length}</div>
        {loading ? (
          <p className="muted" aria-live="polite">Chargement des commandes…</p>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Référence</th><th>Client</th><th>Montant</th><th>Statut</th><th>Date</th></tr></thead>
                <tbody>
                  {visible.map(order => (
                    <tr key={order.id}>
                      <td><strong>{order.order_number}</strong></td>
                      <td>{order.customer_name}<br /><a href={"mailto:" + encodeURIComponent(order.customer_email)}>{order.customer_email}</a><br />{order.customer_phone || "—"}</td>
                      <td>{Number(order.total).toLocaleString("fr-FR")} {order.currency}</td>
                      <td><select aria-label={"Statut de la commande " + order.order_number} value={order.status} disabled={updating !== null} onChange={event => void change(order.id,event.target.value)}>{statuses.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>{updating===order.id&&<small className="muted"> Enregistrement…</small>}</td>
                      <td>{new Date(order.created_at).toLocaleDateString("fr-FR")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filtered.length && <div className="empty-state"><h3>{rows.length ? "Aucune commande correspondante" : "Aucune commande pour le moment"}</h3><p className="muted">{rows.length ? "Modifiez la recherche ou le filtre de statut." : "Les nouvelles commandes apparaîtront ici."}</p>{(search||statusFilter!=="all")&&<button className="btn btn-outline" type="button" onClick={()=>{setSearch("");setStatusFilter("all");}}>Effacer les filtres</button>}</div>}
            </div>
            {filtered.length>PAGE_SIZE&&<nav className="orders-pagination" aria-label="Pagination des commandes"><button className="btn btn-outline" type="button" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Précédent</button><span>Page {page} / {pageCount}</span><button className="btn btn-outline" type="button" disabled={page>=pageCount} onClick={()=>setPage(p=>p+1)}>Suivant</button></nav>}
          </>
        )}
      </div>
      <style jsx>{`
        .orders-toolbar{display:grid;grid-template-columns:minmax(220px,2fr) minmax(150px,1fr) minmax(170px,1fr) auto;align-items:end;gap:12px;margin:22px 0 10px;padding:16px;border:1px solid var(--border);border-radius:15px;background:var(--surface)}
        .orders-toolbar .field{margin:0}.orders-search{min-width:0}.orders-refresh{margin-bottom:0}
        .orders-summary{font-size:12px;color:var(--muted);margin:12px 0}
        .orders-pagination{display:flex;align-items:center;justify-content:center;gap:14px;margin:20px 0;font-size:12px}
        @media(max-width:760px){.orders-toolbar{grid-template-columns:1fr 1fr}.orders-search{grid-column:1/-1}.orders-refresh{width:100%}}
        @media(max-width:420px){.orders-toolbar{grid-template-columns:1fr}.orders-search{grid-column:auto}}
      `}</style>
    </main>
  );
}
