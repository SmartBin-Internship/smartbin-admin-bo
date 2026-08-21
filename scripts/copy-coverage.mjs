import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const sourceDir = resolve("coverage");
const targetDir = resolve("..", "coverage");
const files = ["coverage-summary.json", "lcov.info", "clover.xml"];

if (!existsSync(sourceDir)) {
  process.exit(0);
}

mkdirSync(targetDir, { recursive: true });

for (const file of files) {
  const sourceFile = resolve(sourceDir, file);
  if (existsSync(sourceFile)) {
    copyFileSync(sourceFile, resolve(targetDir, file));
  }
}
