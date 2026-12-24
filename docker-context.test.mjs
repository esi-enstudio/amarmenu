import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

function ignoreFile(path) {
  const file = fileURLToPath(new URL(path, import.meta.url));

  return existsSync(file) ? readFileSync(file, "utf8") : "";
}

function assertHasPatterns(content, patterns, file) {
  for (const pattern of patterns) {
    assert.ok(
      content.split(/\r?\n/).includes(pattern),
      `${file} must exclude ${pattern}`,
    );
  }
}

test("production build contexts exclude local environment files", () => {
  assertHasPatterns(
    ignoreFile("./.dockerignore"),
    ["**/.env", "**/.env.*", "!**/.env.example"],
    ".dockerignore",
  );
  assertHasPatterns(
    ignoreFile("./backend/.dockerignore"),
    [".env", ".env.*", "!.env.example"],
    "backend/.dockerignore",
  );
  assertHasPatterns(
    ignoreFile("./frontend/.dockerignore"),
    [".env", ".env.*", "!.env.example"],
    "frontend/.dockerignore",
  );
});

test("production build contexts exclude local uploads and generated data", () => {
  assertHasPatterns(
    ignoreFile("./.dockerignore"),
    [
      "**/storage/app/public/*",
      "!**/storage/app/public/.gitignore",
      "**/storage/logs/*",
      "!**/storage/logs/.gitignore",
      "**/storage/framework/testing",
    ],
    ".dockerignore",
  );
  assertHasPatterns(
    ignoreFile("./backend/.dockerignore"),
    [
      "storage/app/public/*",
      "!storage/app/public/.gitignore",
      "storage/logs/*",
      "!storage/logs/.gitignore",
      "storage/framework/cache/data/*",
      "!storage/framework/cache/data/.gitignore",
      "storage/framework/sessions/*",
      "!storage/framework/sessions/.gitignore",
      "storage/framework/testing/",
      "storage/framework/views/*",
      "!storage/framework/views/.gitignore",
    ],
    "backend/.dockerignore",
  );
  assertHasPatterns(
    ignoreFile("./frontend/.dockerignore"),
    ["dist/", ".astro/"],
    "frontend/.dockerignore",
  );
});

test("production build contexts exclude development dependencies and upload symlinks", () => {
  assertHasPatterns(
    ignoreFile("./.dockerignore"),
    ["**/node_modules", "**/vendor", "backend/public/storage"],
    ".dockerignore",
  );
  assertHasPatterns(
    ignoreFile("./backend/.dockerignore"),
    ["vendor/"],
    "backend/.dockerignore",
  );
  assertHasPatterns(
    ignoreFile("./frontend/.dockerignore"),
    ["node_modules/"],
    "frontend/.dockerignore",
  );
});

test("production backend and Reverb runtime are ready for the realtime profile", () => {
  const backendDockerfile = readFileSync(
    fileURLToPath(new URL("./backend/Dockerfile", import.meta.url)),
    "utf8",
  );
  const productionCompose = readFileSync(
    fileURLToPath(new URL("./docker-compose.production.yml", import.meta.url)),
    "utf8",
  );

  assert.match(
    backendDockerfile,
    /docker-php-ext-install[^\r\n]*\bpcntl\b/,
    "backend image must install PCNTL for Reverb signal handling",
  );
  assert.match(
    productionCompose,
    /reverb:[\s\S]*CACHE_STORE:[^\n]*array/,
    "Reverb must use an isolated in-memory cache in the realtime network",
  );
  assert.match(
    productionCompose,
    /reverb:[\s\S]*healthcheck:[\s\S]*8080/,
    "Reverb must have a private TCP health check",
  );
});

test("root development frontend installs dependencies when its named volume is stale", () => {
  const compose = readFileSync(
    fileURLToPath(new URL("./docker-compose.yml", import.meta.url)),
    "utf8",
  );
  const frontendSection = compose.match(
    /^  frontend:\n([\s\S]*?)(?=\n  [a-zA-Z0-9_-]+:\n)/m,
  );

  assert.ok(frontendSection, "root Compose must define a frontend service");
  assert.match(
    frontendSection[1],
    /npm ci/,
    "frontend startup must refresh its dependency volume before running Astro",
  );
});
