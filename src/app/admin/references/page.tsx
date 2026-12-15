import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import ReferencesManager from "./manager";

export default async function AdminReferences() {
  const user = await requireAdmin();
  if (!user) redirect("/compte");
  return (
    <main className="page-shell">
      <div className="container">
        <div className="section-kicker">GESTION DU CATALOGUE</div>
        <h1 className="page-title">Références constructeur</h1>
        <p className="muted">Enregistrez les références OEM, fabricant et alternatives. Toute nouvelle référence reste « À vérifier » jusqu'à son contrôle par l'administrateur. Les références non validées ne servent pas à la recherche publique.</p>
        <ReferencesManager />
      </div>
    </main>
  );
}
