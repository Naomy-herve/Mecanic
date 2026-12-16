"use client";

import { useState } from "react";
import Link from "next/link";

type Mode = "login" | "register";

export default function Account() {
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setOk("");
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/auth/" + (mode === "login" ? "login" : "register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Une erreur est survenue.");
      setOk("Connexion réussie. Redirection…");
      window.location.assign(data.user.role === "admin" ? "/admin" : data.user.staffRoles?.length ? "/equipe" : "/compte/profil");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  function changeMode(next: Mode) {
    if (busy || next === mode) return;
    setMode(next);
    setError("");
    setOk("");
  }

  return (
    <main className="page-shell">
      <div className="container auth-wrap">
        <div className="section-kicker">ESPACE CLIENT</div>
        <h1 className="page-title">Bienvenue chez KIA PIÈCE</h1>
        <p className="muted">Connectez-vous pour retrouver vos demandes et commandes, ou créez votre espace client.</p>

        <section className="auth-card account-auth-card" aria-label="Authentification">
          <div className="account-auth-switch" role="group" aria-label="Choisir une action">
            <button type="button" className={"btn " + (mode === "login" ? "btn-primary" : "btn-outline")} aria-pressed={mode === "login"} onClick={() => changeMode("login")}>Connexion</button>
            <button type="button" className={"btn " + (mode === "register" ? "btn-primary" : "btn-outline")} aria-pressed={mode === "register"} onClick={() => changeMode("register")}>Créer un compte</button>
          </div>

          {error && <p className="notice error" role="alert">{error}</p>}
          {ok && <p className="notice" role="status">{ok}</p>}

          <form onSubmit={submit} aria-busy={busy}>
            {mode === "register" && (
              <div className="field">
                <label htmlFor="fullName">Nom complet</label>
                <input id="fullName" name="fullName" autoComplete="name" required minLength={2} maxLength={100} disabled={busy}/>
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Adresse e-mail</label>
              <input id="email" name="email" type="email" autoComplete="email" required disabled={busy}/>
            </div>
            <div className="field">
              <label htmlFor="password">Mot de passe</label>
              <input id="password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 10 : 1} disabled={busy}/>
              {mode === "register" && <small className="muted">10 caractères minimum.</small>}
            </div>
            <button className="btn btn-primary account-submit" type="submit" disabled={busy}>
              {busy ? <><span className="account-spinner" aria-hidden="true"/> Veuillez patienter…</> : mode === "login" ? "Se connecter" : "Créer mon compte"}
            </button>
          </form>
        </section>
        <p className="muted account-back-link">Retour à la <Link href="/">boutique</Link>.</p>
      </div>
      <style jsx>{`
        .account-auth-card{max-width:520px;margin:26px auto 0}
        .account-auth-switch{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:22px}
        .account-auth-switch .btn{width:100%}
        .account-submit{width:100%;margin-top:8px}
        .account-back-link{text-align:center;margin-top:20px}
        .account-back-link a{color:var(--red);font-weight:800}
        .account-spinner{width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:account-spin .7s linear infinite}
        @keyframes account-spin{to{transform:rotate(360deg)}}
        @media(max-width:420px){.account-auth-switch{grid-template-columns:1fr}}
        @media(prefers-reduced-motion:reduce){.account-spinner{animation:none}}
      `}</style>
    </main>
  );
}
