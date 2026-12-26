import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const developmentConfig = readFileSync(
  fileURLToPath(new URL("./default.conf", import.meta.url)),
  "utf8",
);
const stagingConfig = readFileSync(
  fileURLToPath(new URL("./local-staging.conf", import.meta.url)),
  "utf8",
);
const productionConfigPath = fileURLToPath(new URL("./production.conf", import.meta.url));
const productionConfig = existsSync(productionConfigPath)
  ? readFileSync(productionConfigPath, "utf8")
  : "";
const stagingCompose = readFileSync(
  fileURLToPath(new URL("../docker-compose.local-staging.yml", import.meta.url)),
  "utf8",
);

function locationBlock(config, path) {
  const escapedPath = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = config.match(
    new RegExp(`location(?:\\s+(?:\\^~|=))?\\s+${escapedPath}\\s*\\{([\\s\\S]*?)\\n\\s*\\}`),
  );

  assert.ok(match, `missing location for ${path}`);

  return match[1];
}

test("dev proxy routes Laravel API before Astro BFF", () => {
  const laravelLocation = locationBlock(developmentConfig, "/api/v1/");
  const laravelBaseLocation = locationBlock(developmentConfig, "/api/v1");
  const bffLocation = locationBlock(developmentConfig, "/api/");

  assert.match(laravelBaseLocation, /return\s+308\s+\/api\/v1\//);
  assert.ok(
    developmentConfig.indexOf("\n    location ^~ /api/v1/ {") <
      developmentConfig.indexOf("\n    location ^~ /api/ {"),
  );
  assert.match(laravelLocation, /try_files\s+\$uri\s+\$uri\/\s+\/index\.php/);
  assert.match(bffLocation, /proxy_pass\s+http:\/\/host\.docker\.internal:3000;/);
  assert.match(
    locationBlock(developmentConfig, "/"),
    /proxy_pass\s+http:\/\/host\.docker\.internal:3000;/,
  );
  assert.doesNotMatch(developmentConfig, /location\s+\/api\s*\{/);
});

test("dev Reverb route returns 503 when the service is unavailable", () => {
  const realtimeLocation = locationBlock(developmentConfig, "/app/");
  const unavailableLocation = locationBlock(developmentConfig, "@reverb_unavailable");

  assert.match(realtimeLocation, /proxy_pass\s+http:\/\/\$reverb_upstream;/);
  assert.match(realtimeLocation, /error_page\s+502\s+503\s+504\s+=503\s+@reverb_unavailable/);
  assert.match(unavailableLocation, /return\s+503/);
});

test("local staging routes private WSS to an optional Reverb service", () => {
  const realtimeLocation = locationBlock(stagingConfig, "/app/");
  const reverbService = stagingCompose.match(
    /^  reverb:\n([\s\S]*?)(?=^  [a-z][a-z0-9-]*:|^volumes:)/m,
  )?.[1];

  assert.ok(reverbService, "local staging must define a Reverb service");
  assert.match(realtimeLocation, /set\s+\$reverb_upstream\s+reverb:8080;/);
  assert.match(realtimeLocation, /proxy_pass\s+http:\/\/\$reverb_upstream;/);
  assert.match(realtimeLocation, /proxy_http_version\s+1\.1/);
  assert.match(realtimeLocation, /proxy_set_header\s+Upgrade\s+\$http_upgrade/);
  assert.match(realtimeLocation, /proxy_set_header\s+Connection\s+\$connection_upgrade/);
  assert.match(realtimeLocation, /error_page\s+502\s+503\s+504\s+=503/);
  assert.match(realtimeLocation, /proxy_read_timeout\s+1h/);
  assert.match(realtimeLocation, /proxy_buffering\s+off/);
  assert.match(reverbService, /reverb:start/);
  assert.match(reverbService, /image: amarmenu-reverb-staging:local/);
  assert.match(reverbService, /dockerfile: Dockerfile\.reverb-staging/);
  assert.match(reverbService, /profiles:\s*\n\s+- realtime/);
  assert.match(reverbService, /networks:\s*\n\s+- realtime/);
  assert.match(reverbService, /source: reverb_cache/);
  assert.doesNotMatch(reverbService, /source: backend_cache/);
  assert.match(reverbService, /CACHE_STORE: array/);
  assert.match(stagingCompose, /reverb_cache:\s*\n\s+name: amarmenu-local-staging-reverb-cache/);
  assert.match(
    stagingCompose,
    /^  realtime:\n    name: amarmenu-local-staging-realtime\n    driver: bridge\n    internal: true$/m,
  );
  assert.doesNotMatch(reverbService, /^\s+ports:/m);
});

test("local-only Reverb runtime image includes PCNTL without changing the backend image", () => {
  const dockerfilePath = fileURLToPath(
    new URL("../backend/Dockerfile.reverb-staging", import.meta.url),
  );
  const dockerfile = existsSync(dockerfilePath)
    ? readFileSync(dockerfilePath, "utf8")
    : "";

  assert.match(dockerfile, /^FROM amarmenu-backend:latest$/m);
  assert.match(dockerfile, /docker-php-ext-install pcntl/);
});

test("dev access log format omits query strings and Referer", () => {
  const logFormat = developmentConfig.match(/^\s*log_format\s+safe\s+([^;]+);/m)?.[1];

  assert.ok(logFormat, "missing safe access log format");
  assert.match(logFormat, /\$uri/);
  assert.doesNotMatch(logFormat, /\$(?:request|request_uri|args|http_referer)\b/);
  assert.match(developmentConfig, /^\s*access_log\s+\/var\/log\/nginx\/access\.log\s+safe;/m);
});

test("production proxy splits Laravel API, Astro BFF, and private Reverb routes", () => {
  const laravelLocation = locationBlock(productionConfig, "/api/v1/");
  const bffLocation = locationBlock(productionConfig, "/api/");
  const realtimeLocation = locationBlock(productionConfig, "/app/");
  const pageLocation = locationBlock(productionConfig, "/");

  assert.match(laravelLocation, /try_files\s+\$uri\s+\$uri\/\s+\/index\.php/);
  assert.match(bffLocation, /set\s+\$frontend_upstream\s+frontend:3000;/);
  assert.match(bffLocation, /proxy_pass\s+http:\/\/\$frontend_upstream;/);
  assert.match(realtimeLocation, /set\s+\$reverb_upstream\s+reverb:8080;/);
  assert.match(realtimeLocation, /proxy_pass\s+http:\/\/\$reverb_upstream;/);
  assert.match(realtimeLocation, /error_page\s+502\s+503\s+504\s+=503/);
  assert.match(pageLocation, /proxy_pass\s+http:\/\/\$frontend_upstream;/);
});

test("all proxy configs keep the Laravel API base path out of the Astro BFF", () => {
  for (const file of ["default.conf", "local-staging.conf", "production.conf"]) {
    const configPath = fileURLToPath(new URL(`./${file}`, import.meta.url));
    const config = existsSync(configPath) ? readFileSync(configPath, "utf8") : "";

    assert.match(
      locationBlock(config, "/api/v1"),
      /return\s+308\s+\/api\/v1\//,
      `${file} must route the Laravel API base path consistently`,
    );
  }
});

test("production WebSocket proxy has upgrade headers and bounded timeouts", () => {
  const realtimeLocation = locationBlock(productionConfig, "/app/");

  assert.match(realtimeLocation, /proxy_http_version\s+1\.1/);
  assert.match(realtimeLocation, /proxy_set_header\s+Upgrade\s+\$http_upgrade/);
  assert.match(realtimeLocation, /proxy_set_header\s+Connection\s+\$connection_upgrade/);
  assert.match(realtimeLocation, /proxy_connect_timeout\s+5s/);
  assert.match(realtimeLocation, /proxy_read_timeout\s+1h/);
  assert.match(realtimeLocation, /proxy_send_timeout\s+1h/);
  assert.match(realtimeLocation, /proxy_buffering\s+off/);
});

test("edge proxy configs overwrite client-supplied X-Forwarded-For with the real remote address", () => {
  for (const file of ["default.conf", "local-staging.conf"]) {
    const configPath = fileURLToPath(new URL(`./${file}`, import.meta.url));
    const config = existsSync(configPath) ? readFileSync(configPath, "utf8") : "";

    assert.doesNotMatch(
      config,
      /\$proxy_add_x_forwarded_for/,
      `${file} must not trust client-supplied X-Forwarded-For`,
    );
    const forwardedValues = [...config.matchAll(/proxy_set_header\s+X-Forwarded-For\s+([^;]+);/g)].map(
      (match) => match[1].trim(),
    );
    assert.ok(forwardedValues.length > 0, `${file} must set X-Forwarded-For`);
    for (const value of forwardedValues) {
      assert.equal(value, "$remote_addr", `${file} must set X-Forwarded-For to $remote_addr`);
    }
  }
});

test("production proxy preserves the ingress-overwritten forwarding chain", () => {
  const laravelLocation = locationBlock(productionConfig, "/api/");
  const pageLocation = locationBlock(productionConfig, "/");

  assert.match(laravelLocation, /proxy_set_header\s+X-Forwarded-For\s+\$proxy_add_x_forwarded_for;/);
  assert.match(pageLocation, /proxy_set_header\s+X-Forwarded-For\s+\$proxy_add_x_forwarded_for;/);
});

test("all Nginx configs send baseline security headers and HTTPS configs send HSTS", () => {
  for (const file of ["default.conf", "local-staging.conf", "production.conf"]) {
    const configPath = fileURLToPath(new URL(`./${file}`, import.meta.url));
    const config = readFileSync(configPath, "utf8");

    for (const header of [
      "Content-Security-Policy",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
    ]) {
      assert.match(config, new RegExp(`add_header\\s+${header}\\s+`), `${file} must send ${header}`);
    }
    assert.match(config, /frame-ancestors 'none'/);
    assert.match(config, /X-Frame-Options "DENY"/);
    assert.match(config, /X-Content-Type-Options "nosniff"/);
  }

  for (const file of ["local-staging.conf", "production.conf"]) {
    const config = readFileSync(fileURLToPath(new URL(`./${file}`, import.meta.url)), "utf8");
    assert.match(config, /add_header\s+Strict-Transport-Security\s+"max-age=31536000; includeSubDomains"\s+always;/);
  }
});

test("all Nginx CSP policies match the hashed inline theme script without unsafe inline scripts", () => {
  const layoutSource = readFileSync(
    fileURLToPath(new URL("../frontend/src/layouts/Layout.astro", import.meta.url)),
    "utf8",
  );
  const inlineScript = layoutSource.match(/<script is:inline>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(inlineScript, "Layout.astro must contain the single inline script");
  const expectedHash = `'sha256-${createHash("sha256").update(inlineScript, "utf8").digest("base64")}'`;

  for (const config of [developmentConfig, stagingConfig, productionConfig]) {
    const policies = [...config.matchAll(/add_header\s+Content-Security-Policy\s+"([^"]+)"/g)].map(
      ([, policy]) => policy,
    );
    assert.ok(policies.length > 0, "Nginx config must define a Content-Security-Policy");
    for (const policy of policies) {
      assert.ok(policy.includes(`script-src 'self' ${expectedHash};`), "script-src must pin the inline script hash");
      assert.doesNotMatch(policy, /script-src[^;]*'unsafe-inline'/);
      assert.match(policy, /connect-src 'self';/);
      assert.doesNotMatch(policy, /connect-src[^;]*wss?:/);
    }
  }
});

test("all Nginx access log formats omit query strings and Referer", () => {
  for (const file of ["default.conf", "local-staging.conf", "production.conf"]) {
    const configPath = fileURLToPath(new URL(`./${file}`, import.meta.url));
    const config = existsSync(configPath) ? readFileSync(configPath, "utf8") : "";
    const logFormats = [...config.matchAll(/log_format\s+[^\s]+\s+([\s\S]*?);/g)];

    assert.ok(logFormats.length > 0, `${file} must define an access log format`);
    for (const [, format] of logFormats) {
      assert.match(format, /\$uri/, `${file} must log the URI path`);
      assert.doesNotMatch(
        format,
        /\$(?:request|request_uri|args|http_referer)\b/,
        `${file} access logs must omit query-bearing request values and Referer`,
      );
    }
  }
});
