const puppeteer = require('puppeteer');
const fs = require('fs');
const {JSDOM} = require('jsdom');

const URL =
  'https://deepvalue.co.il/companies/28081b07-bf58-4ed2-8aca-ead1e274ba2c?tab=financials&period=quarterly';

const LAST_N = 8;

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();

  await page.goto(URL, { waitUntil: 'networkidle0' });

  // Get FULL rendered HTML
  const html = await page.content();
  await browser.close();

  fs.writeFileSync('page.html', html, 'utf8');

  const dom = new JSDOM(html);
  const document = dom.window.document;

  function normalizeText(el) {
    return el.textContent
      .replace(/\s+/g, ' ')
      .replace(/\u200E|\u200F/g, '')
      .trim();
  }

  const possibleTables = [
    ...document.querySelectorAll('table'),
    ...document.querySelectorAll('[role="table"]'),
    ...document.querySelectorAll('div[class*="table"], div[class*="Table"]')
  ];

  let output = [];

  possibleTables.forEach((table) => {
    let rows = [];

    if (table.querySelectorAll('tr').length > 0) {
      rows = [...table.querySelectorAll('tr')].map(tr =>
        [...tr.children].map(td => normalizeText(td))
      );
    } else {
      const rowEls = table.querySelectorAll('[role="row"], div[class*="row"]');
      rows = [...rowEls].map(row =>
        [...row.children].map(cell => normalizeText(cell))
      );
    }

    if (rows.length < 2) return;

    const header = rows[0];
    const sectionTitle = header[0];
    if (!sectionTitle) return;

    const keepFrom = Math.max(1, header.length - LAST_N);

    output.push('');
    output.push('==============================');
    output.push(sectionTitle);
    output.push('==============================');
    output.push('');

    output.push(
      sectionTitle + '\t' + header.slice(keepFrom).join('\t')
    );

    rows.slice(1).forEach(row => {
      if (!row[0]) return;
      output.push(
        row[0] + '\t' + row.slice(keepFrom).join('\t')
      );
    });
  });

  fs.writeFileSync('financials.txt', output.join('\n'), 'utf8');
  console.log('✔ financials.txt created');
})();
