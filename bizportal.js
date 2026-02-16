const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
  // Array of Bizportal URLs
  // const urls = [
  //   'https://www.bizportal.co.il/capitalmarket/quote/performance/1166768',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/720011',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1134402',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1166974',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1123355',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1188242',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1170877',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1178334',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1194695',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1180173',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1082635',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1172287',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1082114',
  //   'https://www.bizportal.co.il/capitalmarket/quote/reports/1098755',

  // ];

  const urls = [
    'https://www.bizportal.co.il/capitalmarket/quote/reports/1156926',
    'https://www.bizportal.co.il/capitalmarket/quote/reports/1226885',
    'https://www.bizportal.co.il/capitalmarket/quote/reports/1181643'
  ]

  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();

  let finalOutput = '';

  const extractTable = async (selector) => {
    return await page.evaluate((sel) => {
      const table = document.querySelector(sel);
      if (!table) return null;

      const headers = Array.from(table.querySelectorAll('thead th'))
        .slice(1)
        .map(th => th.textContent.trim());

      const rows = Array.from(table.querySelectorAll('tbody tr')).map(tr => {
        const label = tr.querySelector('label.tbl_chk_label')?.textContent.trim() ||
                      tr.querySelector('td')?.textContent.trim(); // fallback for subheaders
        const values = Array.from(tr.querySelectorAll('td span.num')).map(span =>
          span.textContent.replace(/,/g, '').trim()
        );
        return { label, values };
      });

      const comment = table.nextElementSibling?.classList.contains('tbl_comment')
        ? table.nextElementSibling.textContent.trim()
        : null;

      return { headers, rows, comment };
    }, selector);
  };

  const tables = {
    'רווח והפסד': '#profit-and-loss-report',
    'מאזן': '#balance-sheet-report',
    'תזרים מזומנים': '#cash-flow-report',
    'יחסים פיננסים (%)': '#financial-ratios-report'
  };

  for (const url of urls) {
    await page.goto(url);

    // Extract stock name
    const stockName = await page.evaluate(() => {
      const h1 = document.querySelector('h1.paper_h1');
      return h1 ? h1.textContent.trim() : 'Unknown Stock';
    });

    console.log(`Extracting data for ${stockName}...`);

    let stockOutput = `=== ${stockName} ===\n\n`;

    for (const [name, selector] of Object.entries(tables)) {
      const table = await extractTable(selector);
      if (!table) continue;

      stockOutput += `${name}\n`;
      stockOutput += '\t' + table.headers.join('\t') + '\n';

      for (const row of table.rows) {
        if (row.values.length === 0) {
          // Subheader
          stockOutput += row.label + '\n';
        } else {
          stockOutput += `${row.label}\t${row.values.join('\t')}\n`;
        }
      }

      // Add extra text after רווח והפסד
      if (name === 'רווח והפסד') {
        stockOutput += 'נתונים באלפי ₪ למעט רווח למניה\n';
      }

      if (table.comment) stockOutput += table.comment + '\n';
      stockOutput += '\n'; // extra newline between tables
    }

    // Separate each stock with extra newlines
    finalOutput += stockOutput + '\n\n';
  }

  await browser.close();

  // Write to file
  fs.writeFileSync('bizportal_stocks.txt', finalOutput, 'utf8');
  console.log('Data written to bizportal_stocks.txt');
})();
