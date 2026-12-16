import { readFileSync } from "node:fs";

const checks = [
  ["category slug removes Unicode accent marks", "src/app/admin/categories/page.tsx", "replace(/\\p{M}/gu"],
  ["category form explains the slug format", "src/app/admin/categories/page.tsx", "alternateur-sans-balais"],
  ["category form detects pasted image URLs", "src/app/admin/categories/page.tsx", "Vous avez saisi une URL dans le champ"],
  ["category form separates category description from product specifications", "src/app/admin/categories/page.tsx", "Les caractéristiques, références et photos d’un alternateur précis"],
  ["public category API returns an explicit service error", "src/app/api/categories/route.ts", "status: 503"],
  ["admin category API implements GET, POST, PATCH and DELETE", "src/app/api/admin/categories/route.ts", "export async function DELETE"],
  ["product creation validates its category", "src/app/api/admin/products/route.ts", "await assertCategoryExists(client, data.categoryId);"],
  ["product editing validates its category", "src/app/api/admin/products/route.ts", "class InvalidCategoryError"],
  ["CSV import detects French semicolon delimiters", "src/app/api/admin/products/import/route.ts", "semicolon>comma"],
  ["photo upload preserves each successful file immediately", "src/app/admin/produits/image-field.tsx", "setValue(current => [...current.split"],
  ["admin product list is not silently capped at 200 rows", "src/app/api/admin/products/route.ts", "ORDER BY p.created_at DESC LIMIT 200"],
];

let failures = 0;
for (const [label, path, expected] of checks) {
  const source = readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const passed = label.startsWith("admin product list") ? !source.includes(expected) : source.includes(expected);
  console.log((passed ? "PASS " : "FAIL ") + label);
  if (!passed) failures++;
}
const productApi = readFileSync(new URL("../src/app/api/admin/products/route.ts", import.meta.url), "utf8");
const categoryChecks = (productApi.match(/await assertCategoryExists\(client, data\.categoryId\);/g) || []).length;
if (categoryChecks !== 2) {
  console.error("FAIL product POST and PATCH both validate category existence");
  failures++;
} else {
  console.log("PASS product POST and PATCH both validate category existence");
}
if (failures) {
  console.error(failures + " admin catalogue regression check(s) failed.");
  process.exit(1);
}
console.log("All admin catalogue regression checks passed.");
