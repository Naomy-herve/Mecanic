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
        .reference-index__top{display:flex;justify-content:space-between;align-items:center;gap:18px;margin-bottom:clamp(52px,10vh,104px);flex-wrap:wrap}
        .reference-index__brand{font-size:12px;letter-spacing:.18em;font-weight:700;color:#ff526b}
        .reference-index__back{color:#f2f0e9;text-decoration:none;border:1px solid #46515c;border-radius:999px;padding:10px 16px;font-size:12px}
        .reference-index__back:hover{border-color:#ff526b;color:#ff9aaa}
        .reference-index h1{font-size:clamp(38px,7vw,76px);line-height:.98;letter-spacing:-.055em;max-width:820px;margin:0 0 18px}
        .reference-index__intro{color:#aab3bc;max-width:640px;line-height:1.7;font-size:14px;margin:0 0 34px}
        .reference-index__menu{position:relative;display:inline-block;max-width:100%}
        .reference-index__trigger{list-style:none;display:flex;align-items:center;gap:14px;min-height:54px;padding:0 19px;border:1px solid #536170;border-radius:10px;background:#1b2733;color:#f2f0e9;cursor:pointer;font-size:13px;font-weight:700;transition:border-color .2s ease,background .2s ease}
        .reference-index__trigger::-webkit-details-marker{display:none}
        .reference-index__trigger:hover,.reference-index__menu[open]>.reference-index__trigger{border-color:#ff526b;background:#222f3c}
        .reference-index__trigger-icon{display:inline-flex;width:22px;height:22px;align-items:center;justify-content:center;font-size:20px;color:#ff526b}
        .reference-index__count{display:inline-flex;align-items:center;justify-content:center;min-width:25px;height:23px;padding:0 7px;border-radius:999px;background:#302b35;color:#ff8798;font-size:11px}
        .reference-index__chevron{margin-left:6px;color:#aab3bc;transition:transform .2s ease}
        .reference-index__menu[open] .reference-index__chevron{transform:rotate(180deg)}
        .reference-index__panel{position:absolute;z-index:20;top:calc(100% + 10px);left:0;width:min(760px,calc(100vw - 36px));max-height:min(68vh,560px);overflow:auto;padding:12px;border:1px solid #3d4b59;border-radius:13px;background:#151f29;box-shadow:0 24px 70px rgba(0,0,0,.48);animation:reference-menu-in .18s ease-out}
        .reference-index__panel-label{padding:7px 9px 12px;color:#8997a4;font-size:10px;letter-spacing:.16em;text-transform:uppercase}
        .reference-index__grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
        .reference-index__link{min-height:50px;display:flex;align-items:center;gap:11px;padding:10px 12px;border:1px solid #34414d;border-radius:8px;background:#1b2733;color:#f2f0e9;text-decoration:none;transition:transform .2s ease,border-color .2s ease,background .2s ease}
        .reference-index__link:hover{transform:translateY(-1px);border-color:#ff526b;background:#263441}
        .reference-index__number{color:#ff526b;font-size:11px;font-weight:800;flex:none}
        .reference-index__label{font-size:12px;line-height:1.35}
        .reference-index__arrow{margin-left:auto;color:#8c98a4;font-size:15px}
        .reference-index__note{margin-top:54px;padding-top:18px;border-top:1px solid #34414d;color:#8f9ba6;font-size:12px;line-height:1.7}
        @keyframes reference-menu-in{from{opacity:0;transform:translateY(-5px)}to{opacity:1;transform:translateY(0)}}
        @media(max-width:560px){.reference-index__top{margin-bottom:54px}.reference-index__panel{width:min(420px,calc(100vw - 36px));max-height:65vh}.reference-index__grid{grid-template-columns:1fr}.reference-index__trigger{width:100%;justify-content:flex-start}.reference-index__menu{width:100%}.reference-index__note{margin-top:42px}}
        @media(prefers-reduced-motion:reduce){.reference-index__trigger,.reference-index__chevron,.reference-index__link{transition:none}.reference-index__panel{animation:none}.reference-index__link:hover{transform:none}}
      `}</style>
      <div className="reference-index__inner">
        <header className="reference-index__top">
          <div className="reference-index__brand">KIA PIÈCE / ESPACES & EXPÉRIENCES</div>
          <Link className="reference-index__back" href="/">← Retour au site officiel</Link>
        </header>
        <h1>Explorer les 13 espaces.</h1>
        <p className="reference-index__intro">
          Retrouvez les expériences de KIA PIÈCE dans un menu compact. Choisissez une page pour l’ouvrir dans un nouvel onglet, sans quitter cet espace.
        </p>
        <details className="reference-index__menu">
          <summary className="reference-index__trigger">
            <span className="reference-index__trigger-icon" aria-hidden="true">☰</span>
            <span>Menu des pages</span>
            <span className="reference-index__count">13</span>
            <span className="reference-index__chevron" aria-hidden="true">⌄</span>
          </summary>
          <div className="reference-index__panel">
            <div className="reference-index__panel-label">Navigation indépendante · 13 destinations</div>
            <nav className="reference-index__grid" aria-label="Menu des treize pages de référence">
              {pages.map(([number, label, slug]) => (
                <Link className="reference-index__link" href={`/reference/${slug}`} target="_blank" rel="noopener noreferrer" key={slug}
                  aria-label={`${number} — ${label}, ouvrir dans un nouvel onglet`}>
                  <span className="reference-index__number">{number}</span>
                  <span className="reference-index__label">{label}</span>
                  <span className="reference-index__arrow" aria-hidden="true">↗</span>
                </Link>
              ))}
            </nav>
          </div>
        </details>
        <p className="reference-index__note">
          Les espaces d’administration restent protégés par la connexion administrateur. Les catalogues affichent uniquement les données réellement enregistrées.
        </p>
      </div>
    </main>
  );
}
