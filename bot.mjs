import { chromium } from 'playwright';
import nodemailer from 'nodemailer';

// ── Config ───────────────────────────────────────────────────────────────────
const LOGIN_URL = 'https://yagp.dancecompgenie.com/Dance-Competition/default.aspx?action=master-form';
const USERNAME = process.env.YAGP_USER || 'kathytasgn@hotmail.com';
const PASSWORD = process.env.YAGP_PASS || '2468910';

const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || 'kathytasgn@gmail.com';
const NOTIFY_PHONE = process.env.NOTIFY_PHONE || '687272988';

// SMTP (usa una contraseña de aplicación de Gmail)
const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587', 10);
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';

const TARGET_KEYWORDS = ['barcelona', 'barna'];

// ── Helpers ──────────────────────────────────────────────────────────────────
async function sendEmail(subject, body) {
  if (!SMTP_USER || !SMTP_PASS) {
    console.log('[EMAIL] SMTP no configurado. Para enviar correos, configura las variables SMTP_USER y SMTP_PASS.');
    console.log(`[EMAIL] Asunto: ${subject}`);
    console.log(`[EMAIL] Cuerpo: ${body}`);
    return;
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  await transporter.sendMail({
    from: SMTP_USER,
    to: NOTIFY_EMAIL,
    subject,
    text: body,
  });
  console.log('[EMAIL] Notificación enviada a', NOTIFY_EMAIL);
}

async function sendSMS(subject, body) {
  if (!SMTP_USER || !SMTP_PASS) {
    console.log('[SMS] SMTP no configurado, no se puede enviar SMS.');
    return;
  }

  // Gateways email→SMS para operadores españoles
  const gateways = [
    `${NOTIFY_PHONE}@movistar.es`,
    `${NOTIFY_PHONE}@vodafone.es`,
    `${NOTIFY_PHONE}@orange.es`,
    `${NOTIFY_PHONE}@yoigo.es`,
  ];

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  for (const to of gateways) {
    try {
      await transporter.sendMail({
        from: SMTP_USER,
        to,
        subject: '',
        text: `${subject}\n\n${body}`.slice(0, 140),
      });
    } catch (e) {
      console.log(`[SMS] Fallo al enviar a ${to}: ${e.message}`);
    }
  }
  console.log('[SMS] Intentos de SMS enviados a', gateways.join(', '));
}

// ── Bot ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log('[BOT] Iniciando…');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ locale: 'es-ES' });
  const page = await context.newPage();

  try {
    // 1. Ir a la página (redirige a login)
    console.log('[BOT] Navegando a', LOGIN_URL);
    await page.goto(LOGIN_URL, { waitUntil: 'networkidle', timeout: 30000 });

    // 2. Login
    console.log('[BOT] Haciendo login…');
    await page.fill('#ctl00_cpSite_ctl01_Login1_UserName', USERNAME);
    await page.fill('#ctl00_cpSite_ctl01_Login1_Password', PASSWORD);
    await page.click('#ctl00_cpSite_ctl01_Login1_LoginButton');

    // 3. Esperar a que cargue la página principal (master-form)
    await page.waitForURL('**/default.aspx?action=master-form', { timeout: 20000 });
    await page.waitForSelector('#ctl00_cpSite_ctl01_ddlLocation', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // 4. Leer las opciones del selector de ubicación
    const options = await page.$$eval(
      '#ctl00_cpSite_ctl01_ddlLocation option',
      (opts) => opts.map((o) => ({ value: o.value, text: o.text.trim() }))
    );

    console.log('[BOT] Opciones disponibles:');
    options.forEach((o) => console.log(`  - ${o.text}`));

    // 5. Buscar keywords en las opciones
    const textLower = options.map((o) => o.text.toLowerCase());
    const found = TARGET_KEYWORDS.some((kw) =>
      textLower.some((t) => t.includes(kw))
    );

    // 6. Notificar resultado
    const dateStr = new Date().toLocaleString('es-ES', {
      timeZone: 'Europe/Madrid',
    });
    const optionsList = options.map((o) => `• ${o.text}`).join('\n');

    if (found) {
      const subject = '🎯 YAGP BARCELONA DISPONIBLE';
      const body = `¡Se ha detectado "Barcelona" en el selector de ubicaciones!\n\nFecha: ${dateStr}\n\nOpciones encontradas:\n${optionsList}`;
      console.log(`[BOT] ${subject}`);
      await sendEmail(subject, body);
      await sendSMS(subject, body);
    } else {
      const subject = '❌ YAGP Barcelona NO disponible';
      const body = `No se ha encontrado Barcelona en el selector.\n\nFecha: ${dateStr}\n\nOpciones actuales:\n${optionsList}`;
      console.log(`[BOT] ${subject}`);
      await sendEmail(subject, body);
    }

    console.log('[BOT] Proceso completado.');
  } catch (err) {
    console.error('[BOT] Error:', err.message);
    await sendEmail(
      '⚠️ YAGP Bot - Error',
      `Error en la ejecución del bot:\n\n${err.message}\n\n${err.stack}`
    ).catch(() => {});
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
