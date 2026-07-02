import { chromium } from 'playwright';

const LOGIN_URL = 'https://yagp.dancecompgenie.com/Dance-Competition/default.aspx?action=master-form';
const USERNAME = process.env.YAGP_USER || 'kathytasgn@hotmail.com';
const PASSWORD = process.env.YAGP_PASS || '2468910';

const WHATSAPP_PHONE = '34687272988';
const WHATSAPP_APIKEY = process.env.WHATSAPP_APIKEY || '';

const TARGET_KEYWORDS = ['barcelona', 'barna'];

async function sendWhatsApp(message) {
  if (!WHATSAPP_APIKEY) {
    console.log('[WA] WHATSAPP_APIKEY no configurado. Mensaje:\n' + message);
    return;
  }

  const url = `https://api.callmebot.com/whatsapp.php?phone=${WHATSAPP_PHONE}&text=${encodeURIComponent(message)}&apikey=${WHATSAPP_APIKEY}`;

  const res = await fetch(url);
  const text = await res.text();
  console.log('[WA] Respuesta Callmebot:', text);
}

async function main() {
  console.log('[BOT] Iniciando…');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ locale: 'es-ES' });
  const page = await context.newPage();

  try {
    console.log('[BOT] Navegando a', LOGIN_URL);
    await page.goto(LOGIN_URL, { waitUntil: 'networkidle', timeout: 30000 });

    console.log('[BOT] Haciendo login…');
    await page.fill('#ctl00_cpSite_ctl01_Login1_UserName', USERNAME);
    await page.fill('#ctl00_cpSite_ctl01_Login1_Password', PASSWORD);
    await page.click('#ctl00_cpSite_ctl01_Login1_LoginButton');

    await page.waitForURL('**/default.aspx?action=master-form', { timeout: 20000 });
    await page.waitForSelector('#ctl00_cpSite_ctl01_ddlLocation', { timeout: 15000 });
    await page.waitForTimeout(2000);

    const options = await page.$$eval(
      '#ctl00_cpSite_ctl01_ddlLocation option',
      (opts) => opts.map((o) => ({ value: o.value, text: o.text.trim() }))
    );

    console.log('[BOT] Opciones disponibles:');
    options.forEach((o) => console.log(`  - ${o.text}`));

    const textLower = options.map((o) => o.text.toLowerCase());
    const found = TARGET_KEYWORDS.some((kw) =>
      textLower.some((t) => t.includes(kw))
    );

    const dateStr = new Date().toLocaleString('es-ES', {
      timeZone: 'Europe/Madrid',
    });
    const optionsList = options.map((o) => `• ${o.text}`).join('\n');

    if (found) {
      const msg = `🎯 YAGP BARCELONA DISPONIBLE\n\nSe ha detectado "Barcelona" en el selector.\n\nFecha: ${dateStr}\n\nOpciones:\n${optionsList}`;
      console.log(`[BOT] 🎯 BARCELONA DISPONIBLE`);
      await sendWhatsApp(msg);
    } else {
      const msg = `❌ YAGP Barcelona NO disponible\n\nFecha: ${dateStr}\n\nOpciones actuales:\n${optionsList}`;
      console.log(`[BOT] ❌ No disponible`);
      await sendWhatsApp(msg);
    }

    console.log('[BOT] Proceso completado.');
  } catch (err) {
    console.error('[BOT] Error:', err.message);
    await sendWhatsApp(`⚠️ YAGP Bot - Error\n\n${err.message}`).catch(() => {});
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
