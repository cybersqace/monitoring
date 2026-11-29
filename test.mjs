import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

try {
  const response = await page.goto(
    'https://support-rockstargames-com.translate.goog/servicestatus?_x_tr_sl=auto&_x_tr_tl=en&_x_tr_hl=en',
    { waitUntil: 'domcontentloaded', timeout: 90000 }
  );

  await page.waitForTimeout(10000);

  console.log('HTTP STATUS:', response?.status());
  console.log('PAGE TITLE:', await page.title());
  console.log('PAGE TEXT:');
  console.log((await page.locator('body').innerText()).slice(0, 5000));

} catch (error) {
  console.log('BROWSER ERROR:', error.message);
}

await browser.close();
