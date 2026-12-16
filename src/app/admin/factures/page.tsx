"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
type Invoice={id:string;invoice_number:string;status:string;currency:string;subtotal:string;tax_total:string;total:string;amount_paid:string;customer_name:string|null;issued_at:string|null};
type Customer={id:string;full_name:string;email:string};
export default function InvoicesPage(){
 const [rows,setRows]=useState<Invoice[]>([]);
 const [customers,setCustomers]=useState<Customer[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [success,setSuccess]=useState("");
 const [search,setSearch]=useState("");
 const [statusFilter,setStatusFilter]=useState("all");
 const [currencyFilter,setCurrencyFilter]=useState("all");
 const [page,setPage]=useState(1);
 const PAGE_SIZE=10;
 const load=useCallback(async()=>{
  try{
   const [r,c]=await Promise.all([fetch("/api/admin/invoices",{cache:"no-store"}),fetch("/api/admin/customers",{cache:"no-store"})]);
   if([r,c].some(x=>x.status===403)){window.location.href="/compte";return;}
   const [d,cd]=await Promise.all([r.json(),c.json()]);
   if(!r.ok||!c.ok)throw new Error(d.error||cd.error||"Chargement impossible.");
   setRows(d.invoices||[]);setCustomers(cd.customers||[]);
  }catch(e){setError(e instanceof Error?e.message:"Chargement impossible.");}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 async function create(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;setBusy(true);setError("");setSuccess("");
  const form=e.currentTarget;const f=new FormData(form);
  try{
   const r=await fetch("/api/admin/invoices",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({customerId:f.get("customerId")||null,currency:f.get("currency"),items:[{itemType:f.get("itemType"),description:f.get("description"),quantity:f.get("quantity"),unitPrice:f.get("unitPrice"),taxRate:f.get("taxRate")}]})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Création impossible.");
   setSuccess("Facture "+d.invoice.invoice_number+" créée.");form.reset();await load();
  }catch(e){setError(e instanceof Error?e.message:"Création impossible.");}
  finally{setBusy(false);}
 }
 const money=(v:string,c:string)=>Number(v).toLocaleString("fr-FR")+" "+c;
 const filtered=useMemo(()=>{
  const term=search.trim().toLocaleLowerCase("fr");
  return rows.filter(i=>[i.invoice_number,i.customer_name,i.status].filter(Boolean).join(" ").toLocaleLowerCase("fr").includes(term)&&(statusFilter==="all"||i.status===statusFilter)&&(currencyFilter==="all"||i.currency===currencyFilter)).sort((x,y)=>new Date(y.issued_at||0).getTime()-new Date(x.issued_at||0).getTime());
 },[rows,search,statusFilter,currencyFilter]);
 useEffect(()=>{setPage(1);},[search,statusFilter,currencyFilter]);
 const pageCount=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
 const visible=filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
 return <main className="page-shell"><div className="container">
  <div className="section-kicker">DOCUMENTS COMMERCIAUX</div><h1 className="page-title">Factures</h1>
  <p className="muted">Les montants sont calculés côté serveur. Associez chaque facture à un client ; les références de pièces utilisent leur prix enregistré et la main-d’œuvre est saisie par l’administrateur.</p>
  {error&&<p className="notice error" role="alert">{error}</p>}{success&&<p className="notice" role="status">{success}</p>}
  <section className="auth-card" style={{maxWidth:760,margin:"20px 0"}}>
   <h2>Créer une facture</h2>
   <form onSubmit={create}>
    <div className="field"><label htmlFor="invoice-customer">Client</label><select id="invoice-customer" name="customerId" defaultValue=""><option value="">Client non associé</option>{customers.map(c=><option key={c.id} value={c.id}>{c.full_name} · {c.email}</option>)}</select></div>
    <div className="field"><label htmlFor="invoice-currency">Devise</label><select id="invoice-currency" name="currency" defaultValue="MGA"><option>MGA</option><option>EUR</option><option>USD</option></select></div>
    <div className="field"><label htmlFor="invoice-type">Type de ligne</label><select id="invoice-type" name="itemType" defaultValue="service"><option value="part">Pièce</option><option value="labor">Main-d’œuvre</option><option value="service">Prestation</option><option value="other">Autre</option></select></div>
    <div className="field"><label htmlFor="invoice-description">Désignation</label><input id="invoice-description" name="description" required minLength={2}/></div>
    <div className="field"><label htmlFor="invoice-qty">Quantité</label><input id="invoice-qty" name="quantity" type="number" min="0.01" step="0.01" defaultValue="1" required/></div>
    <div className="field"><label htmlFor="invoice-price">Prix unitaire</label><input id="invoice-price" name="unitPrice" type="number" min="0" step="0.01" required/></div>
    <div className="field"><label htmlFor="invoice-tax">Taxe (%)</label><input id="invoice-tax" name="taxRate" type="number" min="0" max="100" step="0.01" defaultValue="0"/></div>
    <button className="btn btn-primary" disabled={busy}>{busy?"Création…":"Créer la facture"}</button>
   </form>
  </section>
  <section className="invoice-toolbar" aria-label="Recherche et filtres des factures"><label className="field"><span>Rechercher</span><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Numéro, client, statut…"/></label><label className="field"><span>Statut</span><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">Tous les statuts</option>{Array.from(new Set(rows.map(i=>i.status))).sort().map(s=><option key={s} value={s}>{s}</option>)}</select></label><label className="field"><span>Devise</span><select value={currencyFilter} onChange={e=>setCurrencyFilter(e.target.value)}><option value="all">Toutes les devises</option>{Array.from(new Set(rows.map(i=>i.currency))).sort().map(c=><option key={c} value={c}>{c}</option>)}</select></label></section><p className="invoice-summary" aria-live="polite">{filtered.length} facture{filtered.length===1?"":"s"} affichée{filtered.length===1?"":"s"} sur {rows.length}</p><div className="table-wrap"><table><thead><tr><th>Facture</th><th>Client</th><th>Total</th><th>Payé</th><th>Statut</th><th>Date</th></tr></thead><tbody>{visible.map(i=><tr key={i.id}><td>{i.invoice_number}</td><td>{i.customer_name||"Non associé"}</td><td>{money(i.total,i.currency)}</td><td>{money(i.amount_paid,i.currency)}</td><td>{i.status}</td><td>{i.issued_at?new Date(i.issued_at).toLocaleDateString("fr-FR"):"—"}</td></tr>)}</tbody></table>{loading&&<p className="muted" style={{padding:18}}>Chargement…</p>}{!loading&&!filtered.length&&<div className="empty-state"><h3>{rows.length?"Aucune facture correspondante":"Aucune facture enregistrée"}</h3><p className="muted">{rows.length?"Modifiez les critères de recherche.":"Les factures créées apparaîtront ici."}</p>{(search||statusFilter!=="all"||currencyFilter!=="all")&&<button className="btn btn-outline" type="button" onClick={()=>{setSearch("");setStatusFilter("all");setCurrencyFilter("all");}}>Effacer les filtres</button>}</div>}</div>{filtered.length>PAGE_SIZE&&<nav className="invoice-pagination" aria-label="Pagination des factures"><button className="btn btn-outline" type="button" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Précédent</button><span>Page {page} / {pageCount}</span><button className="btn btn-outline" type="button" disabled={page>=pageCount} onClick={()=>setPage(p=>p+1)}>Suivant</button></nav>}<style jsx>{`.invoice-toolbar{display:grid;grid-template-columns:minmax(220px,2fr) 1fr 1fr;gap:12px;align-items:end;margin:22px 0 8px;padding:16px;border:1px solid var(--border);border-radius:15px;background:var(--surface)}.invoice-toolbar .field{margin:0}.invoice-summary{font-size:12px;color:var(--muted);margin:12px 0}.invoice-pagination{display:flex;align-items:center;justify-content:center;gap:14px;margin:20px 0;font-size:12px}@media(max-width:650px){.invoice-toolbar{grid-template-columns:1fr}`}</style>
 </div></main>;
}
