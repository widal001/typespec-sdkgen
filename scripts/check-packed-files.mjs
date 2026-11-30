// Fails if a published package would ship test code or fixtures. For each package
// directory given (default: every non-private package under packages/), it lists the
// files `npm pack` would include, without writing a tarball, and checks each path.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const FORBIDDEN = [/(^|\/)tests?\//, /(^|\/)__tests__\//, /(^|\/)fixtures\//, /\.(test|spec)\.[^/]+$/, /^dist\/test\//];

const dirs = process.argv.length > 2
  ? process.argv.slice(2).map((d) => resolve(d))
  : readdirSync(join(root, "packages")).map((d) => join(root, "packages", d));

let failed = false;
for (const dir of dirs) {
  const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  if (manifest.private) continue;
  const [packed] = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: dir, encoding: "utf8" }));
  const bad = packed.files.map((f) => f.path).filter((path) => FORBIDDEN.some((re) => re.test(path)));
  for (const path of bad) console.error(`${manifest.name}: ${path} would be published`);
  if (bad.length) failed = true;
  else console.log(`${manifest.name}: ${packed.files.length} files, none of them tests or fixtures`);
}
process.exit(failed ? 1 : 0);
