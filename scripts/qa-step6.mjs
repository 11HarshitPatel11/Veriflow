import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const require = createRequire(import.meta.url);
const { chromium } = require('../client/node_modules/playwright');
const lighthouse = require('../client/node_modules/lighthouse').default || require('../client/node_modules/lighthouse');

const DIST_DIR = path.resolve('client/dist');
const SCREENS_DIR = path.resolve('docs/design/screens');
const PREVIEW_PORT = 4173;
const CDP_PORT = 9223;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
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
                    {
                        hostname: '127.0.0.1',
                        port: 5000,
                        path: req.url,
                        method: req.method,
                        headers,
                    },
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
            res.writeHead(200, {
                'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            });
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

async function setTheme(page, theme) {
    await page.evaluate((t) => {
        localStorage.setItem('veriflow_theme', t);
        if (t === 'light') {
            document.documentElement.setAttribute('data-theme', 'light');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
    }, theme);
    await page.waitForTimeout(150);
}

async function runLighthouseAudit(url, formFactor, disableStorageReset) {
    console.log(`[LH] Auditing ${url} (${formFactor})...`);
    const flags = {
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
    };
    const result = await lighthouse(url, flags);
    const cats = result.lhr.categories;
    const failingAudits = Object.values(result.lhr.audits)
        .filter((a) => a.score !== null && a.score < 0.9 && ['accessibility', 'best-practices'].some((c) => result.lhr.categories[c].auditRefs.some((r) => r.id === a.id && r.weight > 0)))
        .map((a) => `${a.id}: ${a.title}`);
    return {
        performance: Math.round((cats.performance?.score || 0) * 100),
        accessibility: Math.round((cats.accessibility?.score || 0) * 100),
        bestPractices: Math.round((cats['best-practices']?.score || 0) * 100),
        failingAudits,
    };
}

async function main() {
    fs.mkdirSync(SCREENS_DIR, { recursive: true });
    const server = await startStaticAndProxyServer();
    const chromePath = findChromePath();
    if (!chromePath) throw new Error('Chrome not found');

    const userDataDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'vf-qa-'));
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

    const consoleErrors = [];
    const pageErrors = [];

    try {
        await waitForCdpReady(CDP_PORT);
        const browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`);
        const context = browser.contexts()[0] || (await browser.newContext());
        const page = context.pages()[0] || (await context.newPage());

        page.on('console', (msg) => {
            if (msg.type() === 'error') {
                const txt = msg.text();
                // Filter intentional auth refresh 401 when checking unauthenticated login
                if (!txt.includes('401')) {
                    consoleErrors.push(txt);
                }
            }
        });
        page.on('pageerror', (err) => pageErrors.push(err.message));

        // 1. Unauthenticated /login & /register screenshots + keyboard check + Lighthouse
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('h1', { timeout: 10000 });

        // Keyboard pass on /login
        await page.keyboard.press('Tab');
        const loginTab1 = await page.evaluate(() => document.activeElement?.tagName + '#' + (document.activeElement?.id || ''));
        await page.keyboard.press('Tab');
        const loginTab2 = await page.evaluate(() => document.activeElement?.tagName + '#' + (document.activeElement?.id || ''));
        await page.keyboard.press('Tab');
        const loginTab3 = await page.evaluate(() => document.activeElement?.tagName + '#' + (document.activeElement?.id || ''));

        // Screenshots for login & register (both themes, 1440 & 390)
        for (const route of [
            { name: 'login', path: '/login' },
            { name: 'register', path: '/register' },
        ]) {
            for (const vp of [
                { label: '1440', width: 1440, height: 900 },
                { label: '390', width: 390, height: 844 },
            ]) {
                await page.setViewportSize({ width: vp.width, height: vp.height });
                await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'domcontentloaded' });
                await page.waitForSelector('h1', { timeout: 10000 });
                await page.waitForTimeout(250);
                for (const theme of ['dark', 'light']) {
                    await setTheme(page, theme);
                    await page.screenshot({
                        path: path.join(SCREENS_DIR, `${route.name}-${theme}-${vp.label}.png`),
                    });
                }
            }
        }

        // Lighthouse on /login
        const lhLoginDesktop = await runLighthouseAudit(`${BASE_URL}/login`, 'desktop', false);
        const lhLoginMobile = await runLighthouseAudit(`${BASE_URL}/login`, 'mobile', false);

        // 2. Sign in cleanly for authenticated views & Lighthouse
        console.log('[QA] Signing in...');
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#login-email', { timeout: 10000 });
        await page.fill('#login-email', 'alice@veriflow.test');
        await page.fill('#login-password', 'Password123!');
        await page.click('button[type="submit"]');
        await page.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
        await page.waitForSelector('h1', { timeout: 10000 });
        await page.waitForTimeout(600);

        // Keyboard pass on /
        await page.keyboard.press('Control+k');
        await page.waitForTimeout(250);
        const paletteOpenActive = await page.evaluate(() => Boolean(document.querySelector('[role="dialog"]')));
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
        const paletteClosedAfterEsc = await page.evaluate(() => !document.querySelector('[role="dialog"]'));

        // Lighthouse on / (keep session via disableStorageReset: true)
        const lhHomeDesktop = await runLighthouseAudit(`${BASE_URL}/`, 'desktop', true);
        const lhHomeMobile = await runLighthouseAudit(`${BASE_URL}/`, 'mobile', true);

        // Determine first workflow detail URL for screenshot
        console.log('[QA] Capturing authenticated route screenshots...');
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${BASE_URL}/workflows`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('h1', { timeout: 10000 });
        await page.waitForTimeout(600);
        const firstWorkflowHref = await page.evaluate(() => {
            const links = Array.from(document.querySelectorAll('a[href^="/workflows/"]'));
            const detail = links.find((a) => !a.getAttribute('href').endsWith('/create'));
            return detail ? detail.getAttribute('href') : null;
        });

        const appRoutes = [
            { name: 'overview', path: '/' },
            { name: 'workflows', path: '/workflows' },
            ...(firstWorkflowHref ? [{ name: 'workflow-detail', path: firstWorkflowHref }] : []),
            { name: 'communication', path: '/communication' },
            { name: 'calendar', path: '/calendar' },
            { name: 'audit', path: '/audit' },
            { name: 'settings', path: '/settings' },
        ];

        for (const route of appRoutes) {
            for (const vp of [
                { label: '1440', width: 1440, height: 900 },
                { label: '390', width: 390, height: 844 },
            ]) {
                await page.setViewportSize({ width: vp.width, height: vp.height });
                await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'domcontentloaded' });
                await page.waitForSelector('h1', { timeout: 10000 });
                await page.waitForTimeout(250);
                await page.waitForTimeout(300);
                for (const theme of ['dark', 'light']) {
                    await setTheme(page, theme);
                    await page.screenshot({
                        path: path.join(SCREENS_DIR, `${route.name}-${theme}-${vp.label}.png`),
                    });
                }
            }
        }

        // Interactive overlay screenshots: palette-open & workspace-switcher-open
        for (const vp of [
            { label: '1440', width: 1440, height: 900 },
            { label: '390', width: 390, height: 844 },
        ]) {
            await page.setViewportSize({ width: vp.width, height: vp.height });
            await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
            await page.waitForSelector('h1', { timeout: 10000 });
            await page.waitForTimeout(400);

            for (const theme of ['dark', 'light']) {
                await setTheme(page, theme);

                // Palette open
                await page.keyboard.press('Control+k');
                await page.waitForTimeout(250);
                await page.screenshot({
                    path: path.join(SCREENS_DIR, `palette-open-${theme}-${vp.label}.png`),
                });
                await page.keyboard.press('Escape');
                await page.waitForTimeout(150);

                // Workspace switcher open
                const switcherBtn = page.locator('button[aria-label="Switch workspace"]');
                if (await switcherBtn.first().isVisible()) {
                    await switcherBtn.first().click();
                    await page.waitForTimeout(200);
                    await page.screenshot({
                        path: path.join(SCREENS_DIR, `workspace-switcher-open-${theme}-${vp.label}.png`),
                    });
                    await switcherBtn.first().click();
                } else {
                    await page.keyboard.press('Control+k');
                    await page.waitForTimeout(200);
                    await page.fill('[role="dialog"] input', 'Switch workspace');
                    await page.waitForTimeout(150);
                    await page.screenshot({
                        path: path.join(SCREENS_DIR, `workspace-switcher-open-${theme}-${vp.label}.png`),
                    });
                    await page.keyboard.press('Escape');
                }
            }
        }

        console.log('=== QA RESULTS ===');
        console.log(
            JSON.stringify(
                {
                    keyboard: {
                        loginTabSequence: [loginTab1, loginTab2, loginTab3],
                        paletteOpenViaCtrlK: paletteOpenActive,
                        paletteCloseViaEsc: paletteClosedAfterEsc,
                    },
                    lighthouse: {
                        loginDesktop: lhLoginDesktop,
                        loginMobile: lhLoginMobile,
                        overviewDesktop: lhHomeDesktop,
                        overviewMobile: lhHomeMobile,
                    },
                    consoleErrors,
                    pageErrors,
                    screenshotCount: fs.readdirSync(SCREENS_DIR).filter((f) => f.endsWith('.png')).length,
                    firstWorkflowHref,
                },
                null,
                2
            )
        );
    } finally {
        chromeProc.kill('SIGKILL');
        server.closeAllConnections?.();
        server.close();
        try {
            fs.rmSync(userDataDir, { recursive: true, force: true });
        } catch {
            // ignore windows lock on temp dir cleanup
        }
        process.exit(0);
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
