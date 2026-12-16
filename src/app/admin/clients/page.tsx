"use client";

import { useEffect, useMemo, useState } from "react";

type Customer = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  created_at: string;
  order_count: number;
};

export default function AdminCustomers() {
  const [rows, setRows] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<"recent" | "name" | "orders">("recent");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/admin/customers", { cache: "no-store" });
        const data = await response.json();
        if (response.status === 403) {
          window.location.href = "/compte";
          return;
        }
        if (!response.ok) throw new Error(data.error || "Chargement impossible.");
        if (active) setRows(Array.isArray(data.customers) ? data.customers : []);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Chargement impossible.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("fr");
    return rows.filter((customer) =>
      !term || [customer.full_name, customer.email, customer.phone || ""]
        .some((value) => value.toLocaleLowerCase("fr").includes(term))
    ).sort((left, right) =>
      sort === "name" ? left.full_name.localeCompare(right.full_name, "fr")
        : sort === "orders" ? right.order_count - left.order_count
        : new Date(right.created_at).getTime() - new Date(left.created_at).getTime()
    );
  }, [rows, search, sort]);

  useEffect(() => { setPage(1); }, [search, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <main className="page-shell">
      <div className="container">
        <div className="section-kicker">RELATION CLIENT</div>
        <h1 className="page-title">Clients</h1>
        <p className="muted">
          Consultez les comptes clients et leur historique de commandes.
          Les mots de passe ne sont jamais affichés.
        </p>
        {error && <p className="notice error" role="alert">{error}</p>}
        {!loading && !error && (
          <div className="catalogue-search-row" style={{ margin: "22px 0" }}>
            <label className="catalogue-search-field">
              <span>Rechercher un client</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nom, e-mail ou téléphone…"
                type="search"
              />
            </label>
            <div className="clients-controls">
              <label className="field"><span>Classement</span><select value={sort} onChange={event => setSort(event.target.value as typeof sort)}><option value="recent">Inscriptions récentes</option><option value="name">Nom A à Z</option><option value="orders">Plus de commandes</option></select></label>
              <p className="muted" aria-live="polite">{filtered.length} client{filtered.length > 1 ? "s" : ""}</p>
            </div>
          </div>
        )}
        {loading ? (
          <p className="muted" aria-live="polite">Chargement des clients…</p>
        ) : !error ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Client</th><th>E-mail</th><th>Téléphone</th><th>Commandes</th><th>Inscription</th></tr>
              </thead>
              <tbody>
                {visible.map((customer) => (
                  <tr key={customer.id}>
                    <td>{customer.full_name}</td>
                    <td><a href={"mailto:" + encodeURIComponent(customer.email)}>{customer.email}</a></td>
                    <td>{customer.phone || "—"}</td>
                    <td>{customer.order_count}</td>
                    <td>{new Date(customer.created_at).toLocaleDateString("fr-FR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && (
              <p className="muted" style={{ padding: 18 }}>
                {rows.length ? "Aucun client ne correspond à cette recherche." : "Aucun compte client enregistré."}
              </p>
            )}
          </div>
        ) : null}
        {filtered.length > pageSize && <nav className="clients-pagination" aria-label="Pagination clients"><button type="button" className="btn btn-outline" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Précédent</button><span>Page {page} / {pageCount}</span><button type="button" className="btn btn-outline" disabled={page === pageCount} onClick={() => setPage(value => value + 1)}>Suivant</button></nav>}
      </div>
      <style jsx>{`
        .clients-controls{display:flex;align-items:end;justify-content:space-between;gap:14px;flex-wrap:wrap}
        .clients-controls .field{margin:0;min-width:190px}
        .clients-pagination{display:flex;align-items:center;justify-content:center;gap:14px;margin:20px 0;font-size:12px}
        @media(max-width:520px){.clients-controls{align-items:stretch;flex-direction:column}.clients-controls .field{width:100%}}
      `}</style>
    </main>
  );
}
