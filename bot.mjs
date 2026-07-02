import { chromium } from 'playwright';
import nodemailer from 'nodemailer';

const LOGIN_URL = 'https://yagp.dancecompgenie.com/Dance-Competition/default.aspx?action=master-form';
const USERNAME = process.env.YAGP_USER || 'kathytasgn@hotmail.com';
const PASSWORD = process.env.YAGP_PASS || '2468910';

const RECIPIENT_EMAIL = 'kathytasgn@gmail.com';
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';

const PLACEHOLDER_VALUE = '00000000-0000-0000-0000-000000000000';

const transporter = SMTP_USER && SMTP_PASS ? nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: { user: SMTP_USER, pass: SMTP_PASS },
}) : null;

async function sendEmail(subject, body) {
  if (!transporter) {
    console.log('[EMAIL] SMTP no configurado.');
    console.log(`[EMAIL] Asunto: ${subject}`);
    console.log(`[EMAIL] Cuerpo: ${body}`);
    return;
  }
  await transporter.sendMail({
    from: SMTP_USER,
    to: RECIPIENT_EMAIL,
    subject,
    text: body,
  });
  console.log('[EMAIL] Enviado a', RECIPIENT_EMAIL);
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

    const realOptions = options.filter((o) => o.value !== PLACEHOLDER_VALUE);
    const available = realOptions.map((o) => o.text).filter(Boolean);

    const dateStr = new Date().toLocaleString('es-ES', {
      timeZone: 'Europe/Madrid',
    });
    const allOptionsList = options.map((o) => `• ${o.text}`).join('\n');

    if (available.length > 0) {
      const subject = 'YAGP - Ubicaciones disponibles';
      const body = `Se han detectado ubicaciones en el selector.\n\nFecha: ${dateStr}\n\nUbicaciones:\n${available.join(', ')}\n\nTodas las opciones:\n${allOptionsList}`;
      console.log(`[BOT] Ubicaciones disponibles: ${available.join(', ')}`);
      await sendEmail(subject, body);
    } else {
      const subject = 'YAGP - Sin ubicaciones disponibles';
      const body = `No hay ubicaciones disponibles aún.\n\nFecha: ${dateStr}\n\nOpción actual:\n${allOptionsList}`;
      console.log(`[BOT] Sin ubicaciones disponibles`);
      await sendEmail(subject, body);
    }

    console.log('[BOT] Proceso completado.');
  } catch (err) {
    console.error('[BOT] Error:', err.message);
    await sendEmail('YAGP Bot - Error', err.message).catch(() => {});
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
