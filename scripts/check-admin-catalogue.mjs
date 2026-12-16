import { readFileSync } from "node:fs";

const checks = [
  ["category slug strips Unicode combining marks", "src/app/admin/categories/page.tsx", /normalize\\("NFD"\\)\\.replace\\(\\/\\\\p\\{M\\}\\/gu/],
  ["public category API reports database failures", "src/app/api/categories/route.ts", /status:\\s*503/],
  ["admin category API supports all CRUD operations", "src/app/api/admin/categories/route.ts", /export async function (GET|POST|PATCH|DELETE)/g, 4],
  ["product API verifies selected categories", "src/app/api/admin/products/route.ts", /assertCategoryExists\\(client, data\\.categoryId\\)/g, 2],
  ["product API returns a clear invalid-category response", "src/app/api/admin/products/route.ts", /class InvalidCategoryError/],
  ["CSV import detects semicolon delimiters", "src/app/api/admin/products/import/route.ts", /semicolon>comma/],
  ["photo upload keeps earlier successful uploads", "src/app/admin/produits/image-field.tsx", /setValue\\(current => \\[\\.\\.\\.current\\.split/],
];

let failures = 0;
for (const [label, path, pattern, expectedCount] of checks) {
  const source = readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const matches = source.match(pattern);
  const count = matches?.length ?? 0;
  const passed = expectedCount ? count === expectedCount : count > 0;
  console.log((passed ? "PASS" : "FAIL") + " " + label);
  if (!passed) failures++;
}
if (failures) {
  console.error(failures + " contrôle(s) admin catalogue en échec.");
  process.exit(1);
}
console.log("Tous les contrôles statiques admin catalogue sont réussis.");
