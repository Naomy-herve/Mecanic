import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const home = readFileSync("src/components/home-story.tsx", "utf8");
const header = readFileSync("src/components/site-header.tsx", "utf8");
const footer = readFileSync("src/components/site-footer.tsx", "utf8");
const localized = readFileSync("src/app/[locale]/page.tsx", "utf8");

assert.match(home, /vente de pièces automobiles/i, "L'accueil doit présenter l'activité de vente de pièces automobiles.");
assert.match(home, /garage mécanique/i, "L'accueil doit présenter l'activité de garage mécanique.");
assert.doesNotMatch(home, /À COMPLÉTER|à documenter|Présentation du responsable/i, "Aucun texte provisoire ne doit être visible sur l'accueil.");
assert.match(localized, /automotive parts sales and a mechanical workshop/i, "The English page must describe the confirmed activities.");
assert.match(localized, /vendita di ricambi auto e un.officina meccanica/i, "La pagina italiana deve presentare le attività confermate.");
assert.doesNotMatch(localized, /TO COMPLETE|DA COMPLETARE|A story to be documented|Una storia da documentare/i, "Les pages EN et IT ne doivent contenir aucun placeholder.");
assert.ok(header.includes("Boostez votre Voiture avec les bonne Pièce"), "Le slogan validé doit figurer dans l'en-tête français.");
assert.ok(footer.includes("Boostez votre Voiture avec les bonne Pièce"), "Le slogan validé doit figurer dans le pied de page français.");

console.log("Contrôle réussi : slogan cohérent et contenu d'accueil sans placeholders.");
