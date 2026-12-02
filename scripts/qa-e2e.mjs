import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('../client/node_modules/playwright');

const DIST_DIR = path.resolve('client/dist');
const SCREENS_DIR = path.resolve('docs/design/screens/e2e');
const SERVER_LOG = path.resolve(
    'C:/Users/Harshit Patel/.gemini/antigravity/brain/45624ba9-0ba2-4141-b6c2-b9a96de55fbc/.system_generated/tasks/task-6846.log'
);
const PORT = 4176;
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

async function waitForLogMatch(offset, regex, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        if (fs.existsSync(SERVER_LOG)) {
            const buf = fs.readFileSync(SERVER_LOG);
            const slice = buf.subarray(offset).toString('utf8');
            const m = slice.match(regex);
            if (m) return m[0];
        }
        await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error(`Timed out waiting for log match: ${regex}`);
}

async function setTheme(page, theme) {
    await page.evaluate((t) => {
        localStorage.setItem('veriflow_theme', t);
        if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
        else document.documentElement.removeAttribute('data-theme');
    }, theme);
    await page.waitForTimeout(150);
}

async function snap(page, name) {
    const p = path.join(SCREENS_DIR, `${name}.png`);
    await page.screenshot({ path: p });
    return `docs/design/screens/e2e/${name}.png`;
}

async function main() {
    fs.mkdirSync(SCREENS_DIR, { recursive: true });
    const server = await startServer();
    const browser = await chromium.launch({
        executablePath: findChromePath(),
        headless: true,
    });

    const consoleErrors = [];
    const failedRequests = [];
    const screenshots = [];
    const results = {};

    const runId = Date.now().toString().slice(-6);
    const adminEmail = `qa_admin_${runId}@veriflow.test`;
    const managerEmail = `qa_mgr_${runId}@veriflow.test`;
    const pass1 = 'VeriflowPass123!';
    const pass2 = 'VeriflowReset456!';

    const attachMonitors = (page, label) => {
        page.on('console', (msg) => {
            if (msg.type() === 'error') {
                const txt = msg.text();
                if (!txt.includes('401')) consoleErrors.push(`[${label}] ${txt}`);
            }
        });
        page.on('response', (res) => {
            if (res.status() >= 400 && !(res.status() === 401 && res.url().includes('/auth/refresh'))) {
                failedRequests.push(`[${label}] ${res.status()} ${res.url()}`);
            }
        });
    };

    try {
        const ctx1 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page1 = await ctx1.newPage();
        attachMonitors(page1, 'admin');

        const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page2 = await ctx2.newPage();
        attachMonitors(page2, 'manager');
        let capturedMgrId = null;
        page2.on('response', async (res) => {
            if ((res.url().includes('/auth/register') || res.url().includes('/auth/me') || res.url().includes('/auth/refresh')) && res.ok()) {
                try {
                    const j = await res.json();
                    if (j?._id || j?.user?._id) capturedMgrId = j._id || j.user._id;
                } catch { /* ignore */ }
            }
        });

        // 1. Register admin + verify link from log email driver (dark + light screenshot)
        let logOffset = fs.existsSync(SERVER_LOG) ? fs.statSync(SERVER_LOG).size : 0;
        await page1.goto(`${BASE_URL}/register`, { waitUntil: 'domcontentloaded' });
        await page1.waitForSelector('#register-name');
        await page1.fill('#register-name', 'QA Admin');
        await page1.fill('#register-email', adminEmail);
        await page1.fill('#register-password', pass1);
        await page1.fill('#register-confirm-password', pass1);
        await page1.click('button[type="submit"]');
        await page1.waitForFunction(() => window.location.pathname === '/check-your-email', { timeout: 15000 });
        await page1.waitForTimeout(300);
        screenshots.push(await snap(page1, '01-register-check-email-dark'));
        await setTheme(page1, 'light');
        screenshots.push(await snap(page1, '01-register-check-email-light'));
        await setTheme(page1, 'dark');

        const verifyUrl = await waitForLogMatch(logOffset, /https?:\/\/[^\s"<>]+\/verify-email\?token=[A-Za-z0-9._-]+/);
        const verifyPath = new URL(verifyUrl).pathname + new URL(verifyUrl).search;
        await page1.goto(`${BASE_URL}${verifyPath}`, { waitUntil: 'domcontentloaded' });
        await page1.waitForSelector('h1:has-text("Email verified")', { timeout: 15000 });
        await page1.click('button:has-text("Continue to Veriflow")');
        await page1.waitForFunction(() => window.location.pathname === '/onboarding', { timeout: 15000 });
        results.registerAndVerify = 'PASS';

        // 2. Onboarding create workspace (dark + light screenshot)
        await page1.waitForSelector('#create-org-name');
        await page1.fill('#create-org-name', `QA Studio ${runId}`);
        await page1.waitForTimeout(200);
        screenshots.push(await snap(page1, '02-onboarding-dark'));
        await setTheme(page1, 'light');
        screenshots.push(await snap(page1, '02-onboarding-light'));
        await setTheme(page1, 'dark');
        await page1.click('button:has-text("Create & launch")');
        await page1.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
        await page1.waitForSelector('h1:has-text("Overview")');
        results.onboardingCreateWorkspace = 'PASS';

        // 3. Create invite for MANAGER (dark + light screenshot)
        await page1.goto(`${BASE_URL}/members`, { waitUntil: 'domcontentloaded' });
        await page1.waitForSelector('#member-invite-email');
        logOffset = fs.statSync(SERVER_LOG).size;
        await page1.fill('#member-invite-email', managerEmail);
        await page1.selectOption('#member-invite-role', 'MANAGER');
        await page1.click('button:has-text("Send invitation")');
        await page1.waitForSelector(`td:has-text("${managerEmail}")`, { timeout: 15000 });
        screenshots.push(await snap(page1, '03-invite-created-dark'));
        await setTheme(page1, 'light');
        screenshots.push(await snap(page1, '03-invite-created-light'));
        await setTheme(page1, 'dark');
        const joinUrl = await waitForLogMatch(logOffset, /https?:\/\/[^\s"<>]+\/join\?token=[A-Za-z0-9._-]+/);
        const joinPath = new URL(joinUrl).pathname + new URL(joinUrl).search;
        results.createInvite = 'PASS';

        // 4. Second session registers, verifies, and joins via invite (dark + light screenshot)
        logOffset = fs.statSync(SERVER_LOG).size;
        await page2.goto(`${BASE_URL}/register`, { waitUntil: 'domcontentloaded' });
        await page2.fill('#register-name', 'QA Manager');
        await page2.fill('#register-email', managerEmail);
        await page2.fill('#register-password', pass1);
        await page2.fill('#register-confirm-password', pass1);
        await page2.click('button[type="submit"]');
        await page2.waitForFunction(() => window.location.pathname === '/check-your-email', { timeout: 15000 });
        const mgrVerifyUrl = await waitForLogMatch(logOffset, /https?:\/\/[^\s"<>]+\/verify-email\?token=[A-Za-z0-9._-]+/);
        await page2.goto(`${BASE_URL}${new URL(mgrVerifyUrl).pathname}${new URL(mgrVerifyUrl).search}`, { waitUntil: 'domcontentloaded' });
        await page2.waitForSelector('h1:has-text("Email verified")', { timeout: 15000 });

        await page2.goto(`${BASE_URL}${joinPath}`, { waitUntil: 'domcontentloaded' });
        await page2.waitForSelector('button:has-text("Accept & join workspace")', { timeout: 15000 });
        screenshots.push(await snap(page2, '04-join-invite-dark'));
        await setTheme(page2, 'light');
        screenshots.push(await snap(page2, '04-join-invite-light'));
        await setTheme(page2, 'dark');
        await page2.click('button:has-text("Accept & join workspace")');
        await page2.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
        results.secondSessionJoin = 'PASS';

        // 5. Create APPROVAL workflow with 2 levels (Level 1: MANAGER, Level 2: ADMIN) (dark + light)
        await page1.goto(`${BASE_URL}/workflows/create`, { waitUntil: 'domcontentloaded' });
        await page1.waitForSelector('#workflow-title');
        await page1.fill('#workflow-title', `Budget Approval ${runId}`);
        await page1.fill('#workflow-description', 'Two-level approval regression check.');
        await page1.click('button:has-text("Add level")');
        const selects = page1.locator('select');
        await selects.nth(0).selectOption('MANAGER');
        await selects.nth(1).selectOption('ADMIN');
        screenshots.push(await snap(page1, '05-create-2level-workflow-dark'));
        await setTheme(page1, 'light');
        screenshots.push(await snap(page1, '05-create-2level-workflow-light'));
        await setTheme(page1, 'dark');
        await page1.click('button:has-text("Create workflow")');
        await page1.waitForFunction(() => window.location.pathname === '/workflows', { timeout: 15000 });
        await page1.waitForSelector(`a:has-text("Budget Approval ${runId}")`, { timeout: 15000 });
        const wfHref = await page1.locator(`a:has-text("Budget Approval ${runId}")`).first().getAttribute('href');
        results.create2LevelApproval = 'PASS';

        // Submit workflow if DRAFT
        await page1.goto(`${BASE_URL}${wfHref}`, { waitUntil: 'domcontentloaded' });
        await page1.waitForSelector('h1', { timeout: 10000 });
        const submitBtn = page1.locator('button:has-text("Submit workflow")');
        if (await submitBtn.isVisible().catch(() => false)) {
            await submitBtn.click();
            await page1.waitForTimeout(500);
        }

        // 6. Approve Level 1 with MANAGER (session 2), then Level 2 with ADMIN (session 1)
        await page2.goto(`${BASE_URL}${wfHref}`, { waitUntil: 'domcontentloaded' });
        await page2.waitForSelector('button:has-text("Approve")', { timeout: 15000 });
        await page2.fill('#approval-decision-comment', 'Level 1 approved by Manager');
        await page2.click('button:has-text("Approve")');
        await page2.waitForTimeout(700);
        screenshots.push(await snap(page2, '06-approve-level1-dark'));

        await page1.reload({ waitUntil: 'domcontentloaded' });
        await page1.waitForSelector('button:has-text("Approve")', { timeout: 15000 });
        await page1.fill('#approval-decision-comment', 'Level 2 approved by Admin');
        await page1.click('button:has-text("Approve")');
        await page1.waitForTimeout(700);
        screenshots.push(await snap(page1, '06-approve-level2-dark'));
        results.approveLevel1And2 = 'PASS';

        // 7. Post a comment on the workflow
        await page1.fill('#workflow-comment-input', 'Regression comment verified.');
        await page1.click('button[aria-label="Send comment"]');
        await page1.waitForSelector('text=Regression comment verified.', { timeout: 10000 });
        screenshots.push(await snap(page1, '07-workflow-comment-dark'));
        results.postComment = 'PASS';

        // 8. Send channel message from two sessions (live delivery)
        await page1.goto(`${BASE_URL}/communication`, { waitUntil: 'domcontentloaded' });
        await page1.waitForSelector('button[aria-label="Create channel"]', { timeout: 10000 });
        await page1.click('button[aria-label="Create channel"]');
        await page1.fill('#new-channel-name', `qa-room-${runId}`);
        await page1.click('button:has-text("Create channel")');
        await page1.waitForSelector(`h2:has-text("qa-room-${runId}")`, { timeout: 10000 });

        await page2.goto(`${BASE_URL}/communication`, { waitUntil: 'domcontentloaded' });
        await page2.waitForSelector(`button:has-text("qa-room-${runId}")`, { timeout: 10000 });
        await page2.click(`button:has-text("qa-room-${runId}")`);
        await page2.waitForSelector('#comm-message-input', { timeout: 10000 });

        await page1.fill('#comm-message-input', 'Live ping from Admin');
        await page1.click('button[aria-label="Send message"]');
        await page2.waitForSelector('text=Live ping from Admin', { timeout: 10000 });

        await page2.fill('#comm-message-input', 'Live pong from Manager');
        await page2.click('button[aria-label="Send message"]');
        await page1.waitForSelector('text=Live pong from Manager', { timeout: 10000 });
        screenshots.push(await snap(page1, '08-channel-live-dark'));
        results.channelLiveTwoSessions = 'PASS';

        // 9. Send a DM
        const mgrId = capturedMgrId;
        await page1.click('button[aria-label="Start direct message"]');
        await page1.fill('#new-dm-userid', mgrId);
        await page1.click('button:has-text("Start chat")');
        await page1.waitForSelector('#comm-message-input', { timeout: 10000 });
        await page1.fill('#comm-message-input', 'Direct message regression check');
        await page1.click('button[aria-label="Send message"]');
        await page1.waitForSelector('text=Direct message regression check', { timeout: 10000 });
        screenshots.push(await snap(page1, '09-dm-dark'));
        results.sendDM = 'PASS';

        // 10. Create a calendar event
        await page1.goto(`${BASE_URL}/calendar`, { waitUntil: 'domcontentloaded' });
        await page1.waitForSelector('button:has-text("New event")', { timeout: 10000 });
        await page1.click('button:has-text("New event")');
        await page1.fill('#event-title', `QA Sync ${runId}`);
        const startIso = new Date(Date.now() + 3600000).toISOString().slice(0, 16);
        const endIso = new Date(Date.now() + 7200000).toISOString().slice(0, 16);
        await page1.fill('#event-start', startIso);
        await page1.fill('#event-end', endIso);
        await page1.click('button:has-text("Schedule event")');
        await page1.waitForSelector(`text=QA Sync ${runId}`, { timeout: 10000 });
        screenshots.push(await snap(page1, '10-calendar-event-dark'));
        results.createCalendarEvent = 'PASS';

        // 11. Open Audit logs
        await page1.goto(`${BASE_URL}/audit`, { waitUntil: 'domcontentloaded' });
        await page1.waitForSelector('table', { timeout: 10000 });
        screenshots.push(await snap(page1, '11-audit-logs-dark'));
        results.openAuditLogs = 'PASS';

        // 12. Change workspace (create a 2nd org for Admin or switch org) & 14. Logout-all
        // Create 2nd org via onboarding URL so workspace switcher has 2 orgs
        await page1.goto(`${BASE_URL}/onboarding`, { waitUntil: 'domcontentloaded' });
        await page1.fill('#create-org-name', `Second Space ${runId}`);
        await page1.click('button:has-text("Create & launch")');
        await page1.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
        await page1.click('button[aria-label="Switch workspace"]');
        await page1.waitForSelector(`text=QA Studio ${runId}`, { timeout: 10000 });
        await page1.click(`button:has-text("QA Studio ${runId}")`);
        await page1.waitForTimeout(400);
        screenshots.push(await snap(page1, '12-workspace-switched-dark'));
        results.changeWorkspace = 'PASS';

        // 13. Logout-all other devices in Settings (create a 2nd session first so button is enabled)
        const ctxAdmin2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const pageAdmin2 = await ctxAdmin2.newPage();
        await pageAdmin2.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await pageAdmin2.fill('#login-email', adminEmail);
        await pageAdmin2.fill('#login-password', pass1);
        await pageAdmin2.click('button[type="submit"]');
        await pageAdmin2.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
        await ctxAdmin2.close();

        await page1.goto(`${BASE_URL}/settings`, { waitUntil: 'domcontentloaded' });
        await page1.click('button:has-text("Security & sessions")');
        await page1.waitForSelector('button:has-text("Log out all other devices")', { timeout: 10000 });
        await page1.click('button:has-text("Log out all other devices")');
        await page1.waitForSelector('button:has-text("Log out all others")', { timeout: 5000 });
        await page1.click('button:has-text("Log out all others")');
        await page1.waitForTimeout(500);
        screenshots.push(await snap(page1, '13-settings-logout-all-dark'));
        results.logoutAll = 'PASS';

        // 14. Forgot and reset password (using page2 / manager in fresh incognito context)
        const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page3 = await ctx3.newPage();
        attachMonitors(page3, 'reset');
        logOffset = fs.statSync(SERVER_LOG).size;
        await page3.goto(`${BASE_URL}/forgot-password`, { waitUntil: 'domcontentloaded' });
        await page3.fill('#forgot-email', managerEmail);
        await page3.click('button:has-text("Send reset link")');
        await page3.waitForSelector('h1:has-text("Check your inbox")', { timeout: 10000 });
        const resetUrl = await waitForLogMatch(logOffset, /https?:\/\/[^\s"<>]+\/reset-password\?token=[A-Za-z0-9._-]+/);
        const resetUrlObj = new URL(resetUrl);
        await page3.goto(`${BASE_URL}${resetUrlObj.pathname}${resetUrlObj.search}`, { waitUntil: 'domcontentloaded' });
        await page3.fill('#reset-password', pass2);
        await page3.fill('#reset-confirm-password', pass2);
        await page3.click('button:has-text("Update password")');
        await page3.waitForSelector('h1:has-text("Password reset complete")', { timeout: 15000 });
        screenshots.push(await snap(page3, '14-reset-password-dark'));
        results.forgotAndResetPassword = 'PASS';

        // Verify login with new password works
        await page3.click('button:has-text("Sign in now")');
        await page3.waitForSelector('#login-email', { timeout: 10000 });
        await page3.fill('#login-email', managerEmail);
        await page3.fill('#login-password', pass2);
        await page3.click('button[type="submit"]');
        await page3.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
        results.loginWithResetPassword = 'PASS';

        console.log(
            JSON.stringify(
                {
                    results,
                    consoleErrors,
                    failedRequests,
                    screenshots,
                },
                null,
                2
            )
        );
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
