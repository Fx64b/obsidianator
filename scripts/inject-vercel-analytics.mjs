import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const docsDir = process.argv[2] || "site/docs";
const tag = '    <script defer src="/analytics.js"></script>\n';

for (const entry of readdirSync(docsDir, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
  const filePath = join(docsDir, entry.name);
  const html = readFileSync(filePath, "utf8");
  if (html.includes("/analytics.js")) continue;
  if (!html.includes("</body>")) continue;
  const updated = html.includes("  </body>")
    ? html.replace("  </body>", `${tag}  </body>`)
    : html.replace("</body>", `${tag}</body>`);
  writeFileSync(filePath, updated, "utf8");
}
