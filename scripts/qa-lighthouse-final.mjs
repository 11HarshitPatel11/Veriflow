import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const require = createRequire(import.meta.url);
const { chromium } = require('../client/node_modules/playwright');
const lighthouse = require('../client/node_modules/lighthouse').default || require('../client/node_modules/lighthouse');

const DIST_DIR = path.resolve('client/dist');
const PREVIEW_PORT = 4174;
const CDP_PORT = 9224;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.json': 'application/json',
};

function findChromePath() {
    const candidates = [
        process.env.CHROME_PATH,
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].filter(Boolean);
    return candidates.find((p) => fs.existsSync(p));
}

function startStaticAndProxyServer() {
    return new Promise((resolve) => {
        const server = http.createServer((req, res) => {
            const urlPath = (req.url || '/').split('?')[0];
            if (urlPath.startsWith('/api') || urlPath.startsWith('/socket.io')) {
                const headers = { ...req.headers, host: '127.0.0.1:5000' };
                if (headers.origin) headers.origin = 'http://127.0.0.1:5173';
                if (headers.referer) headers.referer = headers.referer.replace(`127.0.0.1:${PREVIEW_PORT}`, '127.0.0.1:5173');
                const proxyReq = http.request(
                    { hostname: '127.0.0.1', port: 5000, path: req.url, method: req.method, headers },
                    (proxyRes) => {
                        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
                        proxyRes.pipe(res);
                    }
                );
                proxyReq.on('error', (err) => {
                    res.writeHead(502, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: err.message }));
                });
                req.pipe(proxyReq);
                return;
            }
            let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
            if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
                filePath = path.join(DIST_DIR, 'index.html');
            }
            const ext = path.extname(filePath);
            res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
            fs.createReadStream(filePath).pipe(res);
        });
        server.listen(PREVIEW_PORT, '127.0.0.1', () => resolve(server));
    });
}

async function waitForCdpReady(port, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(`http://127.0.0.1:${port}/json/version`);
            if (res.ok) return;
        } catch {
            // retry
        }
        await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error('Timed out waiting for Chrome CDP port');
}

async function runLH(url, formFactor, disableStorageReset) {
    const result = await lighthouse(url, {
        port: CDP_PORT,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['performance', 'accessibility', 'best-practices'],
        formFactor,
        disableStorageReset,
        maxWaitForLoad: 15000,
        maxWaitForFcp: 10000,
        screenEmulation:
            formFactor === 'desktop'
                ? { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false }
                : { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
        throttlingMethod: 'provided',
    });

    const lhr = result.lhr;
    const bpAudits = lhr.categories['best-practices'].auditRefs
        .filter((r) => r.weight > 0)
        .map((r) => lhr.audits[r.id])
        .filter((a) => a && a.score !== null && a.score < 1)
        .map((a) => ({ id: a.id, title: a.title, score: a.score, items: a.details?.items?.slice(0, 5) }));

    const a11yAudits = lhr.categories.accessibility.auditRefs
        .filter((r) => r.weight > 0)
        .map((r) => lhr.audits[r.id])
        .filter((a) => a && a.score !== null && a.score < 1)
        .map((a) => ({ id: a.id, title: a.title, score: a.score, items: a.details?.items?.slice(0, 5)?.map((i) => i.node?.snippet || i) }));

    return {
        finalDisplayedUrl: lhr.finalDisplayedUrl,
        performance: Math.round((lhr.categories.performance?.score || 0) * 100),
        accessibility: Math.round((lhr.categories.accessibility?.score || 0) * 100),
        bestPractices: Math.round((lhr.categories['best-practices']?.score || 0) * 100),
        bpAuditsBelow100: bpAudits,
        a11yAuditsBelow100: a11yAudits,
    };
}

async function main() {
    const server = await startStaticAndProxyServer();
    const chromePath = findChromePath();
    const userDataDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'vf-lh-'));
    const chromeProc = spawn(
        chromePath,
        [
            `--remote-debugging-port=${CDP_PORT}`,
            `--user-data-dir=${userDataDir}`,
            '--no-first-run',
            '--no-default-browser-check',
            '--headless=new',
            '--disable-gpu',
        ],
        { stdio: 'ignore' }
    );

    try {
        await waitForCdpReady(CDP_PORT);
        const loginDesktop = await runLH(`${BASE_URL}/login`, 'desktop', false);
        const loginMobile = await runLH(`${BASE_URL}/login`, 'mobile', false);

        const browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`);
        const context = browser.contexts()[0] || (await browser.newContext());
        const page = context.pages()[0] || (await context.newPage());
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#login-email', { timeout: 10000 });
        await page.fill('#login-email', 'alice@veriflow.test');
        await page.fill('#login-password', 'Password123!');
        await page.click('button[type="submit"]');
        await page.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
        await page.waitForSelector('h1', { timeout: 10000 });
        await page.waitForTimeout(500);

        const overviewDesktop = await runLH(`${BASE_URL}/`, 'desktop', true);
        const overviewMobile = await runLH(`${BASE_URL}/`, 'mobile', true);

        console.log(JSON.stringify({ loginDesktop, loginMobile, overviewDesktop, overviewMobile }, null, 2));
    } finally {
        chromeProc.kill('SIGKILL');
        server.closeAllConnections?.();
        server.close();
        try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch { /* ignore */ }
        process.exit(0);
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
