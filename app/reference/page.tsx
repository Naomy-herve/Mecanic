import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pages de démonstration | KIA PIÈCE",
  description: "Accès indépendant aux 13 expériences et espaces de KIA PIÈCE.",
  robots: { index: false, follow: false },
};

const pages = [
  ["01", "Accueil premium", "accueil-premium"],
  ["02", "Catalogue des pièces", "catalogue-pieces"],
  ["03", "Tableau de bord", "tableau-de-bord"],
  ["04", "Boutique classique", "boutique-classique"],
  ["05", "Catalogue responsive", "catalogue-responsive"],
  ["06", "Comparateur de références", "comparateur-references"],
  ["07", "Statistiques & activité", "statistiques-ventes"],
  ["08", "Gestion de l’inventaire", "gestion-inventaire"],
  ["09", "Recherche par véhicule", "recherche-vehicule"],
  ["10", "Recherche par référence", "recherche-reference"],
  ["11", "Rapports administrateur", "rapports-admin"],
  ["12", "Boutique premium sombre", "boutique-nocturne"],
  ["13", "Résultats & filtres", "resultats-filtres"],
] as const;

export default function ReferenceIndex() {
  return (
    <main className="reference-index">
      <style>{`
        .reference-index{min-height:100vh;background:#101820;color:#f2f0e9;padding:clamp(28px,5vw,64px) clamp(18px,3.2vw,48px);font-family:Arial,Helvetica,sans-serif}
        .reference-index__inner{max-width:1440px;margin:0 auto}
        .reference-index__top{display:flex;justify-content:space-between;align-items:center;gap:18px;margin-bottom:42px;flex-wrap:wrap}
        .reference-index__brand{font-size:12px;letter-spacing:.18em;font-weight:700;color:#ff526b}
        .reference-index__back{color:#f2f0e9;text-decoration:none;border:1px solid #46515c;border-radius:999px;padding:10px 16px;font-size:12px}
        .reference-index__back:hover{border-color:#ff526b;color:#ff9aaa}
        .reference-index h1{font-size:clamp(34px,6vw,68px);line-height:.98;letter-spacing:-.055em;max-width:820px;margin:0 0 18px}
        .reference-index__intro{color:#aab3bc;max-width:640px;line-height:1.7;font-size:14px;margin:0 0 38px}
        .reference-index__grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
        .reference-index__link{min-height:58px;display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid #34414d;border-radius:9px;background:#1b2733;color:#f2f0e9;text-decoration:none;transition:transform .25s ease,border-color .25s ease,background .25s ease}
        .reference-index__link:hover{transform:translateY(-2px);border-color:#ff526b;background:#222f3c}
        .reference-index__number{color:#ff526b;font-size:12px;font-weight:800;flex:none}
        .reference-index__label{font-size:12px;line-height:1.35}
        .reference-index__arrow{margin-left:auto;color:#8c98a4;font-size:16px}
        .reference-index__note{margin-top:32px;padding-top:18px;border-top:1px solid #34414d;color:#8f9ba6;font-size:12px;line-height:1.7}
        @media(max-width:900px){.reference-index__grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:520px){.reference-index__grid{grid-template-columns:1fr}.reference-index__top{margin-bottom:32px}.reference-index__link{min-height:54px}}
        @media(prefers-reduced-motion:reduce){.reference-index__link{transition:none}.reference-index__link:hover{transform:none}}
      `}</style>
      <div className="reference-index__inner">
        <header className="reference-index__top">
          <div className="reference-index__brand">KIA PIÈCE / ESPACES & EXPÉRIENCES</div>
          <Link className="reference-index__back" href="/">← Retour au site officiel</Link>
        </header>
        <h1>Explorer les 13 espaces.</h1>
        <p className="reference-index__intro">
          Ouvrez chaque expérience dans un onglet séparé. Ces pages de référence restent accessibles indépendamment de la navigation principale du site.
        </p>
        <nav className="reference-index__grid" aria-label="Les treize pages de référence">
          {pages.map(([number, label, slug]) => (
            <Link
              className="reference-index__link"
              href={`/reference/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              key={slug}
              aria-label={`${number} — ${label}, ouvrir dans un nouvel onglet`}
            >
              <span className="reference-index__number">{number}</span>
              <span className="reference-index__label">{label}</span>
              <span className="reference-index__arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </nav>
        <p className="reference-index__note">
          Les espaces d’administration restent protégés par la connexion administrateur. Les catalogues affichent uniquement les données réellement enregistrées.
        </p>
      </div>
    </main>
  );
}
