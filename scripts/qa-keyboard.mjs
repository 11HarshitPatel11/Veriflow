import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('../client/node_modules/playwright');

const DIST_DIR = path.resolve('client/dist');
const PORT = 4175;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.json': 'application/json',
};

function findChromePath() {
    return [
        process.env.CHROME_PATH,
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((p) => p && fs.existsSync(p));
}

function startServer() {
    return new Promise((resolve) => {
        const server = http.createServer((req, res) => {
            const urlPath = (req.url || '/').split('?')[0];
            if (urlPath.startsWith('/api') || urlPath.startsWith('/socket.io')) {
                const headers = { ...req.headers, host: '127.0.0.1:5000' };
                if (headers.origin) headers.origin = 'http://127.0.0.1:5173';
                if (headers.referer) headers.referer = headers.referer.replace(`127.0.0.1:${PORT}`, '127.0.0.1:5173');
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
        server.listen(PORT, '127.0.0.1', () => resolve(server));
    });
}

async function setTheme(page, theme) {
    await page.evaluate((t) => {
        localStorage.setItem('veriflow_theme', t);
        if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
        else document.documentElement.removeAttribute('data-theme');
    }, theme);
    await page.waitForTimeout(100);
}

async function inspectFocusStep(page) {
    return page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return { tag: 'BODY', ringVisible: false };
        const cs = getComputedStyle(el);
        const outlineVisible = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
        const boxShadowVisible = cs.boxShadow && cs.boxShadow !== 'none';
        return {
            tag: el.tagName,
            id: el.id || null,
            text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 32),
            href: el.getAttribute('href') || null,
            ringVisible: Boolean(outlineVisible || boxShadowVisible),
        };
    });
}

async function checkPageKeyboard(page, urlPath) {
    const resultByTheme = {};
    for (const theme of ['dark', 'light']) {
        await page.goto(`${BASE_URL}${urlPath}`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('h1', { timeout: 10000 });
        await setTheme(page, theme);
        await page.waitForTimeout(250);

        await page.keyboard.press('Tab');
        const firstFocus = await inspectFocusStep(page);
        const skipLinkExists = firstFocus.href === '#main-content';

        const steps = [firstFocus];
        for (let i = 0; i < 6; i++) {
            await page.keyboard.press('Tab');
            steps.push(await inspectFocusStep(page));
        }

        const uniqueStops = new Set(steps.map((s) => `${s.tag}:${s.id}:${s.text}`)).size;
        const allRingsVisible = steps.every((s) => s.ringVisible);

        resultByTheme[theme] = {
            skipLinkExists,
            logicalTabOrder: uniqueStops >= 3,
            noFocusTrap: uniqueStops >= 3,
            focusRingVisible: allRingsVisible,
            sampleStops: steps.slice(0, 5).map((s) => `${s.tag}${s.id ? '#' + s.id : ''}(${s.text || s.href || ''})`),
        };
    }
    return resultByTheme;
}

async function main() {
    const server = await startServer();
    const browser = await chromium.launch({
        executablePath: findChromePath(),
        headless: true,
    });

    try {
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();

        const report = {};
        report['/login'] = await checkPageKeyboard(page, '/login');
        report['/register'] = await checkPageKeyboard(page, '/register');

        // Keyboard-only login on /login (no mouse!)
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#login-email', { timeout: 10000 });
        await page.focus('#login-email');
        await page.keyboard.type('alice@veriflow.test');
        await page.keyboard.press('Tab');
        await page.keyboard.type('Password123!');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
        await page.waitForSelector('h1', { timeout: 10000 });
        await page.waitForTimeout(500);

        report['/'] = await checkPageKeyboard(page, '/');
        report['/workflows'] = await checkPageKeyboard(page, '/workflows');

        const firstWfHref = await page.evaluate(() => {
            const links = Array.from(document.querySelectorAll('a[href^="/workflows/"]'));
            const detail = links.find((a) => !a.getAttribute('href').endsWith('/create'));
            return detail ? detail.getAttribute('href') : null;
        });

        if (firstWfHref) {
            report[firstWfHref] = await checkPageKeyboard(page, firstWfHref);
        }
        report['/settings'] = await checkPageKeyboard(page, '/settings');

        // Overlay 1: Command Palette open via trigger button + Esc return focus
        await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('h1', { timeout: 10000 });
        await page.waitForTimeout(400);
        await page.focus('button[aria-label="Open command palette"]');
        await page.keyboard.press('Enter');
        await page.waitForSelector('[role="dialog"]', { timeout: 5000 });
        const paletteInputFocused = await page.evaluate(() => document.activeElement?.tagName === 'INPUT');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
        const paletteClosed = await page.evaluate(() => !document.querySelector('[role="dialog"]'));
        const paletteReturnedFocus = await page.evaluate(
            () => document.activeElement?.getAttribute('aria-label') === 'Open command palette'
        );
        report['CommandPalette'] = {
            openedFromTrigger: true,
            inputFocusedOnOpen: paletteInputFocused,
            escCloses: paletteClosed,
            focusReturnedToTrigger: paletteReturnedFocus,
        };

        // Overlay 2: Confirm/Invite Modal open via keyboard + Tab trap + Esc return focus
        const inviteBtnSelector = 'button:has-text("Invite team member")';
        await page.focus(inviteBtnSelector);
        await page.keyboard.press('Enter');
        await page.waitForSelector('[role="dialog"]', { timeout: 5000 });
        const modalFocusStops = [];
        for (let i = 0; i < 6; i++) {
            await page.keyboard.press('Tab');
            modalFocusStops.push(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]'))));
        }
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
        const modalClosed = await page.evaluate(() => !document.querySelector('[role="dialog"]'));
        const modalReturnedFocus = await page.evaluate(() =>
            document.activeElement?.textContent?.includes('Invite team member')
        );
        report['Modal'] = {
            focusStaysInsideModal: modalFocusStops.every(Boolean),
            escCloses: modalClosed,
            focusReturnedToTrigger: modalReturnedFocus,
        };

        console.log(JSON.stringify(report, null, 2));
    } finally {
        await browser.close();
        server.closeAllConnections?.();
        server.close();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
