import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../client/node_modules/playwright');

const REF_PATH = path.resolve('docs/design/veriflow-overview-reference.html');
const REF_URL = pathToFileURL(REF_PATH).href;
const OUR_URL = process.env.OUR_OVERVIEW_URL || 'http://127.0.0.1:5173/dev/design/overview';
const OUT_MD = path.resolve('docs/design/COMPARE.md');

function findChromePath() {
    const candidates = [
        process.env.CHROME_PATH,
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].filter(Boolean);
    return candidates.find((p) => fs.existsSync(p));
}

function normRgb(val) {
    if (!val) return '';
    return val.replace(/\s+/g, '');
}

function parsePx(val) {
    if (typeof val === 'number') return val;
    if (!val || typeof val !== 'string') return NaN;
    const m = val.match(/^-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
}

function comparePadding(refPad, ourPad) {
    const r = refPad.split(' ').map(parsePx);
    const o = ourPad.split(' ').map(parsePx);
    const maxLen = Math.max(r.length, o.length);
    const deltas = [];
    for (let i = 0; i < maxLen; i++) {
        const rv = r[i] ?? r[i % r.length];
        const ov = o[i] ?? o[i % o.length];
        deltas.push(Math.abs(ov - rv));
    }
    const maxD = Math.max(...deltas);
    return {
        delta: `${maxD.toFixed(1)}px`,
        pass: maxD <= 2.0,
    };
}

function compareSinglePx(refVal, ourVal, tolerance = 2.0) {
    const r = parsePx(refVal);
    const o = parsePx(ourVal);
    if (Number.isNaN(r) || Number.isNaN(o)) {
        const match = refVal === ourVal;
        return { delta: match ? '0' : 'MISMATCH', pass: match };
    }
    const d = Math.abs(o - r);
    return {
        delta: `${d.toFixed(1)}px`,
        pass: d <= tolerance,
    };
}

function compareColor(refVal, ourVal) {
    const r = normRgb(refVal);
    const o = normRgb(ourVal);
    const match = r === o;
    return {
        delta: match ? 'exact' : `${r} vs ${o}`,
        pass: match,
    };
}

async function extractMetrics(page, isRef) {
    return page.evaluate((refMode) => {
        const root = refMode
            ? document.querySelector('.app')
            : document.querySelector('[data-testid="overview-replica-app"]');
        const side = root.querySelector('aside');
        const chrome = root.querySelector('header');
        const mnav = root.querySelector('nav[aria-label="Sections"]');
        const mnavLink = mnav ? mnav.querySelector('a') : null;
        const sheet = refMode ? root.querySelector('.sheet') : root.querySelector('main, .main > div:last-child, [data-testid="overview-replica-app"] > div:nth-child(2) > div:last-child');
        const h1 = root.querySelector('h1');
        const hero = root.querySelector('section[aria-label="Summary"]');
        const heroBtn = hero ? hero.querySelector('button') : null;
        const needsCard = root.querySelector('[aria-label="Needs you"]');
        const firstRow = refMode
            ? needsCard?.querySelector('.row')
            : needsCard?.querySelectorAll('div')[1]?.children[0];
        const rowBtns = needsCard ? Array.from(needsCard.querySelectorAll('button')) : [];
        const secondaryRowBtn = rowBtns[1] || rowBtns[0];
        const radar = root.querySelector('section[aria-label="Blocker Radar"]');
        const activeNav = refMode
            ? side?.querySelector('a.on')
            : side?.querySelector('a[aria-current="page"]');

        const pills = needsCard ? Array.from(needsCard.querySelectorAll('span')).filter((el) => {
            const t = el.textContent?.trim();
            return t === 'Approval' || t === 'Blocked' || t === 'Decision';
        }) : [];
        const pillApproval = pills.find((el) => el.textContent?.trim() === 'Approval');
        const pillBlocked = pills.find((el) => el.textContent?.trim() === 'Blocked');
        const pillNeutral = pills.find((el) => el.textContent?.trim() === 'Decision');

        const seg = root.querySelector('[role="group"][aria-label="Range"], [role="radiogroup"][aria-label="Range"]');
        const segActive = seg ? seg.querySelector('button[aria-pressed="true"], button[aria-checked="true"]') : null;

        const cs = (el) => (el ? getComputedStyle(el) : null);
        const rect = (el) => (el ? el.getBoundingClientRect() : null);

        const padStr = (s) => (s ? `${s.paddingTop} ${s.paddingRight} ${s.paddingBottom} ${s.paddingLeft}` : 'N/A');

        const rootCs = cs(root);
        const sideCs = cs(side);
        const sideRect = rect(side);
        const chromeRect = rect(chrome);
        const sheetCs = cs(sheet);
        const heroCs = cs(hero);
        const h1Cs = cs(h1);
        const cardCs = cs(needsCard);
        const rowCs = cs(firstRow);
        const heroBtnRect = rect(heroBtn);
        const heroBtnCs = cs(heroBtn);
        const secBtnRect = rect(secondaryRowBtn);
        const radarCs = cs(radar);
        const activeNavCs = cs(activeNav);
        const pAppCs = cs(pillApproval);
        const pBlkCs = cs(pillBlocked);
        const pNeuCs = cs(pillNeutral);
        const segCs = cs(seg);
        const segActCs = cs(segActive);
        const mnavRect = rect(mnav);
        const mnavLinkRect = rect(mnavLink);

        return {
            sidebarDisplay: sideCs?.display || 'N/A',
            sidebarWidth: sideRect ? `${sideRect.width.toFixed(1)}px` : '0px',
            topbarHeight: chromeRect ? `${chromeRect.height.toFixed(1)}px` : 'N/A',
            sheetRadius: sheetCs?.borderTopLeftRadius || 'N/A',
            sheetBottomRadius: sheetCs?.borderBottomLeftRadius || 'N/A',
            sheetPadding: padStr(sheetCs),
            heroPadding: padStr(heroCs),
            heroRadius: heroCs?.borderTopLeftRadius || 'N/A',
            heroBg: heroCs?.backgroundColor || 'N/A',
            heroBtnHeight: heroBtnRect ? `${heroBtnRect.height.toFixed(1)}px` : 'N/A',
            heroBtnBg: heroBtnCs?.backgroundColor || 'N/A',
            heroBtnColor: heroBtnCs?.color || 'N/A',
            h1Size: h1Cs?.fontSize || 'N/A',
            h1LineHeight: h1Cs?.lineHeight || 'N/A',
            cardRadius: cardCs?.borderTopLeftRadius || 'N/A',
            cardPadding: padStr(cardCs),
            rowPadding: padStr(rowCs),
            rowBtnHeight: secBtnRect ? `${secBtnRect.height.toFixed(1)}px` : 'N/A',
            fontFamily: rootCs?.fontFamily || 'N/A',
            frameBg: rootCs?.backgroundColor || 'N/A',
            sheetBg: sheetCs?.backgroundColor || 'N/A',
            cardBg: cardCs?.backgroundColor || 'N/A',
            radarBg: radarCs?.backgroundColor || 'N/A',
            pillApprovalBg: pAppCs?.backgroundColor || 'N/A',
            pillApprovalColor: pAppCs?.color || 'N/A',
            pillBlockedBg: pBlkCs?.backgroundColor || 'N/A',
            pillBlockedColor: pBlkCs?.color || 'N/A',
            pillNeutralBg: pNeuCs?.backgroundColor || 'N/A',
            pillNeutralColor: pNeuCs?.color || 'N/A',
            activeNavBg: activeNavCs?.backgroundColor || 'N/A',
            activeNavColor: activeNavCs?.color || 'N/A',
            segBg: segCs?.backgroundColor || 'N/A',
            segActiveBg: segActCs?.backgroundColor || 'N/A',
            mnavHeight: mnavRect ? `${mnavRect.height.toFixed(1)}px` : '0px',
            mnavPillHeight: mnavLinkRect ? `${mnavLinkRect.height.toFixed(1)}px` : '0px',
        };
    }, isRef);
}

async function run() {
    const executablePath = findChromePath();
    if (!executablePath) {
        throw new Error('Could not find Chrome or Edge binary locally.');
    }

    const browser = await chromium.launch({
        executablePath,
        headless: true,
        args: ['--no-sandbox', '--disable-gpu'],
    });

    const contexts = [
        { name: 'Dark Desktop (1440x1000)', width: 1440, height: 1000, theme: 'dark' },
        { name: 'Light Desktop (1440x1000)', width: 1440, height: 1000, theme: 'light' },
        { name: 'Dark Mobile (390x844)', width: 390, height: 844, theme: 'dark' },
        { name: 'Light Mobile (390x844)', width: 390, height: 844, theme: 'light' },
    ];

    const mdLines = [
        '# Veriflow Computed Style & Layout Comparison (`COMPARE.md`)',
        '',
        `Generated via Playwright headless Chromium comparing:`,
        `- **Reference:** \`docs/design/veriflow-overview-reference.html\``,
        `- **Replica:** \`/dev/design/overview\` (\`${OUR_URL}\`)`,
        '',
    ];

    let anyFailure = false;

    try {
        for (const scenario of contexts) {
            const refCtx = await browser.newContext({ viewport: { width: scenario.width, height: scenario.height } });
            const refPage = await refCtx.newPage();
            await refPage.goto(REF_URL, { waitUntil: 'load' });
            if (scenario.theme === 'light') {
                await refPage.locator('#th').check({ force: true });
            }
            await refPage.waitForTimeout(450);
            const refMetrics = await extractMetrics(refPage, true);
            await refCtx.close();

            const ourCtx = await browser.newContext({ viewport: { width: scenario.width, height: scenario.height } });
            const ourPage = await ourCtx.newPage();
            await ourPage.addInitScript((t) => {
                localStorage.setItem('veriflow_theme', t);
            }, scenario.theme);
            await ourPage.goto(OUR_URL, { waitUntil: 'networkidle' });
            await ourPage.waitForSelector('[data-testid="overview-replica-app"]');
            await ourPage.waitForTimeout(450);
            const ourMetrics = await extractMetrics(ourPage, false);
            await ourCtx.close();

            mdLines.push(`## ${scenario.name}`);
            mdLines.push('');
            mdLines.push('| Element | Reference | Ours | Delta | Status |');
            mdLines.push('| :--- | :--- | :--- | :--- | :---: |');

            const isMobile = scenario.width <= 860;
            const checks = [
                ...(isMobile
                    ? [
                          { label: 'Mobile nav visibility / pill height', ref: refMetrics.mnavPillHeight, our: ourMetrics.mnavPillHeight, type: 'px' },
                          { label: 'Topbar height', ref: refMetrics.topbarHeight, our: ourMetrics.topbarHeight, type: 'px' },
                      ]
                    : [
                          { label: 'Sidebar width', ref: refMetrics.sidebarWidth, our: ourMetrics.sidebarWidth, type: 'px' },
                          { label: 'Topbar height', ref: refMetrics.topbarHeight, our: ourMetrics.topbarHeight, type: 'px' },
                      ]),
                { label: 'Sheet border-radius (top-left)', ref: refMetrics.sheetRadius, our: ourMetrics.sheetRadius, type: 'px' },
                { label: 'Sheet border-radius (bottom-left)', ref: refMetrics.sheetBottomRadius, our: ourMetrics.sheetBottomRadius, type: 'px' },
                { label: 'Sheet padding', ref: refMetrics.sheetPadding, our: ourMetrics.sheetPadding, type: 'pad' },
                { label: 'Hero padding', ref: refMetrics.heroPadding, our: ourMetrics.heroPadding, type: 'pad' },
                { label: 'Hero border-radius', ref: refMetrics.heroRadius, our: ourMetrics.heroRadius, type: 'px' },
                { label: 'Hero background', ref: refMetrics.heroBg, our: ourMetrics.heroBg, type: 'color' },
                { label: 'Hero CTA height', ref: refMetrics.heroBtnHeight, our: ourMetrics.heroBtnHeight, type: 'px' },
                { label: 'Hero CTA bg', ref: refMetrics.heroBtnBg, our: ourMetrics.heroBtnBg, type: 'color' },
                { label: 'Hero CTA color', ref: refMetrics.heroBtnColor, our: ourMetrics.heroBtnColor, type: 'color' },
                { label: 'h1 font-size', ref: refMetrics.h1Size, our: ourMetrics.h1Size, type: 'px' },
                { label: 'Card border-radius', ref: refMetrics.cardRadius, our: ourMetrics.cardRadius, type: 'px' },
                { label: 'Card padding', ref: refMetrics.cardPadding, our: ourMetrics.cardPadding, type: 'pad' },
                { label: 'Row padding', ref: refMetrics.rowPadding, our: ourMetrics.rowPadding, type: 'pad' },
                { label: 'Row button height', ref: refMetrics.rowBtnHeight, our: ourMetrics.rowBtnHeight, type: 'px' },
                { label: 'Font family', ref: refMetrics.fontFamily, our: ourMetrics.fontFamily, type: 'exact' },
                { label: 'Frame bg', ref: refMetrics.frameBg, our: ourMetrics.frameBg, type: 'color' },
                { label: 'Sheet bg', ref: refMetrics.sheetBg, our: ourMetrics.sheetBg, type: 'color' },
                { label: 'Card bg', ref: refMetrics.cardBg, our: ourMetrics.cardBg, type: 'color' },
                { label: 'Radar bg', ref: refMetrics.radarBg, our: ourMetrics.radarBg, type: 'color' },
                { label: 'Pill Approval bg', ref: refMetrics.pillApprovalBg, our: ourMetrics.pillApprovalBg, type: 'color' },
                { label: 'Pill Approval text', ref: refMetrics.pillApprovalColor, our: ourMetrics.pillApprovalColor, type: 'color' },
                { label: 'Pill Blocked bg', ref: refMetrics.pillBlockedBg, our: ourMetrics.pillBlockedBg, type: 'color' },
                { label: 'Pill Blocked text', ref: refMetrics.pillBlockedColor, our: ourMetrics.pillBlockedColor, type: 'color' },
                { label: 'Pill Neutral bg', ref: refMetrics.pillNeutralBg, our: ourMetrics.pillNeutralBg, type: 'color' },
                { label: 'Pill Neutral text', ref: refMetrics.pillNeutralColor, our: ourMetrics.pillNeutralColor, type: 'color' },
                { label: 'Segmented control bg', ref: refMetrics.segBg, our: ourMetrics.segBg, type: 'color' },
                { label: 'Segmented active bg', ref: refMetrics.segActiveBg, our: ourMetrics.segActiveBg, type: 'color' },
                ...(isMobile
                    ? []
                    : [
                          { label: 'Active nav bg', ref: refMetrics.activeNavBg, our: ourMetrics.activeNavBg, type: 'color' },
                          { label: 'Active nav text', ref: refMetrics.activeNavColor, our: ourMetrics.activeNavColor, type: 'color' },
                      ]),
            ];

            for (const c of checks) {
                let res;
                if (c.type === 'px') res = compareSinglePx(c.ref, c.our);
                else if (c.type === 'pad') res = comparePadding(c.ref, c.our);
                else if (c.type === 'color') res = compareColor(c.ref, c.our);
                else {
                    const normalizedRef = String(c.ref).replace(/"/g, '').toLowerCase();
                    const normalizedOur = String(c.our).replace(/"/g, '').toLowerCase();
                    const match = normalizedRef === normalizedOur;
                    res = { delta: match ? 'exact' : 'diff', pass: match };
                }

                if (!res.pass) anyFailure = true;
                mdLines.push(`| ${c.label} | \`${c.ref}\` | \`${c.our}\` | ${res.delta} | ${res.pass ? 'PASS' : 'FAIL'} |`);
            }
            mdLines.push('');
        }
    } finally {
        await browser.close();
    }

    const output = mdLines.join('\n');
    fs.writeFileSync(OUT_MD, output, 'utf8');
    console.log(output);
    if (anyFailure) {
        console.error('\n❌ Comparison reported one or more deltas > 2px or color mismatches.');
        process.exit(1);
    } else {
        console.log('\n✅ All computed styles and dimensions match within <= 2px and exact colors!');
    }
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});
