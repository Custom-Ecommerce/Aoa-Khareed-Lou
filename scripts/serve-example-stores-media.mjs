// Sprint 15 phase 5D: serves the example stores' local pictures at https://localhost:4100, read-only, for local development only.
//
// The example-stores seed run with --media=local writes every picture to verify/example-stores-media/ (git-ignored) and records its address as
// https://localhost:4100/<public id>.<ext>. This server answers those addresses. It listens on 127.0.0.1 only, serves image files only (GET and HEAD),
// and refuses any path outside the media folder.
//
//   node scripts/serve-example-stores-media.mjs [--media-dir=<dir>] [--cert-dir=<dir>] [--port=4100]
//
// Defaults: --media-dir=verify/example-stores-media, --cert-dir=verify/example-stores-cert, --port=4100 (the seed's addresses use 4100).
//
// Certificate: a throwaway, self-signed certificate for "localhost", made for this machine only. When cert.pem and key.pem are missing from the cert
// folder they are created with openssl (Git for Windows ships it). The folder is under verify/, which git ignores: no key is ever committed. The
// storefront's image optimizer trusts the certificate when it is started with NODE_EXTRA_CA_CERTS=<cert dir>/cert.pem (and
// SITE_CONTENT_IMAGE_HOSTS=localhost); a browser shows the pictures after the certificate warning is accepted once, or with --ignore-certificate-errors.
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:https';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => {
  const hit = process.argv.slice(2).find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const root = resolve(arg('media-dir', join(repo, 'verify', 'example-stores-media')));
const certDir = resolve(arg('cert-dir', join(repo, 'verify', 'example-stores-cert')));
const port = Number(arg('port', '4100'));

const TYPES = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.avif': 'image/avif', '.svg': 'image/svg+xml' };

function fail(message) {
  console.error('serve-example-stores-media: ' + message);
  process.exit(1);
}

/** The openssl to use: on PATH, or the one Git for Windows ships. */
function findOpenssl() {
  const candidates = ['openssl', 'C:/Program Files/Git/mingw64/bin/openssl.exe', 'C:/Program Files/Git/usr/bin/openssl.exe'];
  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ['version'], { stdio: 'ignore' });
      return candidate;
    } catch {
      // try the next one
    }
  }
  return null;
}

/**
 * Creates a self-signed certificate for localhost (825 days) when the cert folder has none. It is an end certificate (CA:FALSE, server auth only,
 * localhost and 127.0.0.1 only), so even if someone adds it to a trust store it cannot vouch for any other site.
 */
function ensureCertificate() {
  const cert = join(certDir, 'cert.pem');
  const key = join(certDir, 'key.pem');
  if (existsSync(cert) && existsSync(key)) return { cert, key };
  const openssl = findOpenssl();
  if (!openssl) fail(`no certificate in ${certDir} and openssl was not found. Put a localhost cert.pem and key.pem there, or install openssl.`);
  mkdirSync(certDir, { recursive: true });
  execFileSync(openssl, [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '825',
    '-keyout', key, '-out', cert,
    '-subj', '/CN=localhost',
    '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1',
    '-addext', 'basicConstraints=critical,CA:FALSE',
    '-addext', 'keyUsage=critical,digitalSignature,keyEncipherment',
    '-addext', 'extendedKeyUsage=serverAuth',
  ], { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
  console.log('made a throwaway localhost certificate in ' + certDir);
  return { cert, key };
}

if (!existsSync(root) || !statSync(root).isDirectory()) {
  fail(`media folder ${root} does not exist. Run the example-stores seed with --media=local first.`);
}
if (!Number.isInteger(port) || port < 1 || port > 65535) fail('--port must be a port number.');

const { cert, key } = ensureCertificate();
const server = createServer({ cert: readFileSync(cert), key: readFileSync(key) }, (req, res) => {
  let file;
  try {
    file = normalize(join(root, decodeURIComponent(new URL(req.url, 'https://localhost').pathname)));
  } catch {
    res.writeHead(400).end();
    return;
  }
  const type = TYPES[extname(file).toLowerCase()];
  const inside = file.startsWith(root + sep);
  if (!inside || !type || (req.method !== 'GET' && req.method !== 'HEAD') || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'content-type': type,
    'content-length': statSync(file).size,
    'cache-control': 'public, max-age=3600',
    'access-control-allow-origin': '*',
    'x-content-type-options': 'nosniff',
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).pipe(res);
});

server.on('error', (error) => fail(error.code === 'EADDRINUSE' ? `port ${port} is already in use (is the server already running?).` : error.message));
server.listen(port, '127.0.0.1', () => {
  console.log(`example-store pictures at https://localhost:${port} from ${root}`);
  console.log(`certificate: ${cert} (give it to the storefront as NODE_EXTRA_CA_CERTS)`);
});
