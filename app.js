#!/usr/bin/env node
/**
 * AUTOPARTS.CO.ZM — app.js startup file for hosting panels.
 * =========================================================
 *
 * Hosting panels (cPanel "Setup Node.js App", aaPanel/Baota, 1Panel,
 * Plesk, PM2, systemd...) look for an `app.js` in the site directory and
 * run it with `node app.js`. A Next.js project has no such file by
 * default — this file is the missing startup file.
 *
 * What it does, in order (all output goes to the panel's log):
 *   1. installs dependencies if `node_modules` is missing  (`npm install`)
 *   2. creates the production build if `.next` is missing  (`npm run build`)
 *   3. starts the Next.js production server — identical to `npm start` —
 *      binding to $HOST (default 0.0.0.0) on $PORT (default 3000).
 *
 * The first start can take 5-10 minutes (install + build); every later
 * start is instant, because steps 1-2 are skipped when the artifacts
 * already exist.
 *
 * Optional environment variables:
 *   PORT        port to listen on           (panel usually sets this; 3000)
 *   HOST        interface to bind           (0.0.0.0)
 *   AUTO_BUILD  set to "0" to disable the automatic build step
 *
 * Preferred one-time setup (skips the auto-install/build entirely):
 *   cd <this folder> && npm install && npm run build
 *   -> then (re)start the app in your panel; app.js boots straight away.
 *
 * Health check for panel uptime monitors: GET /health
 *   -> 200 {"status":"ok","db":"up"} when app + database are healthy.
 */
'use strict';

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const APP_DIR = __dirname;
process.chdir(APP_DIR); // npm/prisma/next all resolve paths from here

const HOST = process.env.HOST || '0.0.0.0';
const PORT = parseInt(process.env.PORT, 10) || 3000;
const AUTO_BUILD = process.env.AUTO_BUILD !== '0';

const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const NPM_OPTS = { stdio: 'inherit', shell: process.platform === 'win32' };
const NEXT_CLI = path.join(APP_DIR, 'node_modules', 'next', 'dist', 'bin', 'next');
const BUILD_ID = path.join(APP_DIR, '.next', 'BUILD_ID');
// next start requires prerender-manifest.json — it is only written by a
// COMPLETED build, so a failed/interrupted build correctly triggers a rebuild.
const PRERENDER_MANIFEST = path.join(APP_DIR, '.next', 'prerender-manifest.json');

const log = (...args) => console.log('[app.js]', ...args);
const die = (msg) => {
  console.error('[app.js] FATAL:', msg);
  process.exit(1);
};

log('autoparts.co.zm — starting up');
log(`app dir : ${APP_DIR}`);
log(`bind    : ${HOST}:${PORT}   node ${process.version}`);
log('note    : the FIRST start runs "npm install" + "npm run build" and can take 5-10 minutes. Later starts are instant.');

// ---------------------------------------------------------------- sanity
if (!fs.existsSync(path.join(APP_DIR, 'package.json'))) {
  die('package.json not found next to app.js — keep app.js inside the autoparts/ folder (next to package.json).');
}
if (!fs.existsSync(path.join(APP_DIR, 'prisma', 'schema.prisma'))) {
  die('prisma/schema.prisma not found — the app.js file must sit in the autoparts/ project folder.');
}

// ------------------------------------------------- bundled demo database
// Relative SQLite URLs ("file:../db/custom.db") are ambiguous inside a
// Next.js build — Prisma resolves them against the build worker's folder
// and the export fails with "Unable to open the database file".
// app.js therefore injects the ABSOLUTE path of the bundled demo database
// (db/custom.db inside this folder) unless DATABASE_URL is already
// set (e.g. your panel env or a production PostgreSQL URL).
if (!process.env.DATABASE_URL) {
  const demoDb = path.resolve(APP_DIR, 'db', 'custom.db');
  if (fs.existsSync(demoDb)) {
    process.env.DATABASE_URL = 'file:' + demoDb;
    log(`using bundled demo database: ${demoDb}`);
  } else {
    log('WARNING: no DATABASE_URL is set and the bundled demo database');
    log(`WARNING: (${demoDb}) was not found. Set DATABASE_URL in the panel`);
    log('WARNING: environment (or autoparts/.env) before relying on the DB.');
  }
}

// ------------------------------------------------- step 1: dependencies
if (!fs.existsSync(path.join(APP_DIR, 'node_modules', 'next', 'package.json'))) {
  log('node_modules is missing — running "npm install" (one-off, please wait)...');
  const r = spawnSync(NPM, ['install', '--no-audit', '--no-fund', '--loglevel=error'], NPM_OPTS);
  if (r.status !== 0) {
    die('"npm install" failed — read the error above, fix it, then restart the app in your panel.');
  }
  log('npm install finished.');
}

// --------------------------------------------- step 2: production build
const hasBuild = fs.existsSync(BUILD_ID) && fs.existsSync(PRERENDER_MANIFEST);
if (!hasBuild) {
  if (!AUTO_BUILD) {
    die(`no complete production build found (${BUILD_ID} missing). Run "npm run build" in ${APP_DIR}, then restart.`);
  }
  log('no production build found — running "npm run build" (one-off, please wait)...');
  const r = spawnSync(NPM, ['run', 'build'], NPM_OPTS);
  if (r.status !== 0) {
    die('"npm run build" failed — read the error above, fix it, then restart the app in your panel.');
  }
  log('production build finished.');
} else {
  log('complete production build found — skipping build.');
}

// ---------------------------------------- step 3: run production server
if (!fs.existsSync(NEXT_CLI)) {
  die('Next.js CLI not found — run "npm install" in ' + APP_DIR + ' and restart.');
}

log(`launching Next.js production server on http://${HOST}:${PORT} ...`);

// Spawn the official `next start` CLI — byte-for-byte the same server as
// `npm start`, so compression, caching and all Next.js behavior match.
const child = spawn(
  process.execPath,
  [NEXT_CLI, 'start', '-H', HOST, '-p', String(PORT)],
  {
    cwd: APP_DIR,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(PORT),
      HOST,
      NEXT_TELEMETRY_DISABLED: '1',
    },
  }
);

child.on('error', (err) => die(`could not launch Next.js server: ${err.message}`));

// Mirror the child's exit so the panel sees a dead app and restarts it.
child.on('exit', (code, signal) => {
  if (signal) {
    log(`server stopped (signal ${signal}).`);
    process.exit(0);
  }
  log(`server exited with code ${code === null ? 0 : code}.`);
  process.exit(code === null ? 0 : code);
});

// Forward stop/restart signals from the panel to the server.
['SIGINT', 'SIGTERM'].forEach((sig) => {
  process.on(sig, () => {
    try { child.kill(sig); } catch (_) { /* already gone */ }
  });
});
