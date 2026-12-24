import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { GET as getMeterReadings } from '../api/meter-readings.mjs';

const host = '127.0.0.1';
const port = Number(process.env.PORT || 8789);
const staticFiles = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/studio.js','studio.js'], ['/studio.css','studio.css'],
  ['/scan.js','scan.js'], ['/scan.css','scan.css'],
  ['/app.js', 'app.js'],
  ['/arrears-workflows.js', 'arrears-workflows.js'],
  ['/arrears-ui.js', 'arrears-ui.js'],
  ['/arrears.css', 'arrears.css'],
  ['/building-rules.js', 'building-rules.js'],
  ['/building-rules-ui.js', 'building-rules-ui.js'],
  ['/building-rules.css', 'building-rules.css'],
  ['/governance.js', 'governance.js'],
  ['/governance-ui.js', 'governance-ui.js'],
  ['/daily-finance-ui.js', 'daily-finance-ui.js'],
  ['/daily-finance.css', 'daily-finance.css'],
  ['/annual-plan.js', 'annual-plan.js'],
  ['/annual-plan-ui.js', 'annual-plan-ui.js'],
  ['/annual-plan.css', 'annual-plan.css'],
  ['/owners-guide-data.js', 'owners-guide-data.js'],
  ['/owners-guide-ui.js', 'owners-guide-ui.js'],
  ['/owners-guide.css', 'owners-guide.css'],
  ['/building-setup.js', 'building-setup.js'],
  ['/building-setup.css', 'building-setup.css'],
  ['/decision-voting.js', 'decision-voting.js'],
  ['/decision-voting-ui.js', 'decision-voting-ui.js'],
  ['/decision-voting-controller.js', 'decision-voting-controller.js'],
  ['/decision-voting-print.js', 'decision-voting-print.js'],
  ['/decision-voting.css', 'decision-voting.css'],
  ['/governance.css', 'governance.css'],
  ['/advisory.js', 'advisory.js'],
  ['/advisory-ui.js', 'advisory-ui.js'],
  ['/advisory-controller.js', 'advisory-controller.js'],
  ['/advisory.css', 'advisory.css'],
  ['/plans.js', 'plans.js'],
  ['/legal-rules.js', 'legal-rules.js'],
  ['/premium.js', 'premium.js'],
  ['/premium.css', 'premium.css'],
  ['/document-workflows.js', 'document-workflows.js'],
  ['/document-templates.js', 'document-templates.js'],
  ['/document-controller.js', 'document-controller.js'],
  ['/document-workspace.css', 'document-workspace.css'],
  ['/document-print.css', 'document-print.css'],
  ['/style.css', 'style.css'],
  ['/workspace-theme.css', 'workspace-theme.css'],
  ['/resident-experience.css', 'resident-experience.css'],
  ['/premium-interface.css', 'premium-interface.css'],
  ['/premium-dashboard.css', 'premium-dashboard.css'],
  ['/premium-resident.css', 'premium-resident.css'],
  ['/assets/yonetir-residence.webp', 'assets/yonetir-residence.webp'],
  ['/assets/fonts/manrope-regular.woff', 'assets/fonts/manrope-regular.woff'],
  ['/assets/fonts/manrope-bold.woff', 'assets/fonts/manrope-bold.woff'],
  ['/favicon.svg', 'favicon.svg'],
  ['/logo.svg', 'logo.svg'],
  ['/logo-lockup.svg', 'logo-lockup.svg'],
]);
const types = {
  html: 'text/html; charset=utf-8',
  mjs:'text/javascript',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  woff: 'font/woff',
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${host}`);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    if (url.pathname === '/api/meter-readings') {
      const result = await getMeterReadings(new Request(url));
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(request.method === 'HEAD' ? undefined : await result.text());
      return;
    }
    const file = /^\/reader\/[a-zA-Z0-9.-]+$/.test(url.pathname) && !url.pathname.includes('..') ? 'dist'+url.pathname : staticFiles.get(url.pathname);
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    const body = await readFile(new URL(`../${file}`, import.meta.url));
    response.writeHead(200, {
      'Content-Type': types[file.split('.').at(-1)],
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    console.error(error);
    response.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ message: 'Örnek sayaç servisi yanıt veremedi.' }));
  }
});

server.listen(port, host, () => console.log(`PIST Yönetir http://${host}:${server.address().port}`));
