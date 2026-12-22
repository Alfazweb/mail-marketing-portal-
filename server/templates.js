export const GLOBAL_AI_LOGO = 'https://globalai.ayurrishi.in/global-ai-ayurrishi-logo.jpg';
export const DEFAULT_APP_BASE_URL = (process.env.APP_URL || 'https://mail-marketing-portal.vercel.app').replace(/\/$/, '');

export function buildLeadPulseTemplateHtml({
  videoPageUrl = `${DEFAULT_APP_BASE_URL}/video`,
  videoSrcUrl = `${DEFAULT_APP_BASE_URL}/leadpulse-demo.mp4`,
  heroImgUrl = `${DEFAULT_APP_BASE_URL}/leadpulse-hero.svg`,
  workflowImgUrl = `${DEFAULT_APP_BASE_URL}/leadpulse-workflow.svg`,
  videoPosterUrl = `${DEFAULT_APP_BASE_URL}/leadpulse-video-thumb.svg`,
  whatsappNumber = '+91 93102 56515',
  whatsappHref = 'https://wa.me/919310256515?text=DEMO%20-%20LeadPulse%20AI',
  websiteUrl = 'https://globalai.ayurrishi.in/',
  footerCompany = 'Global AI Ayurrishi',
} = {}) {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LeadPulse AI — ${footerCompany}</title>
  <style type="text/css">
    body, table, td, p, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { border-collapse: collapse; }
    img { border: 0; outline: none; text-decoration: none; display: block; max-width: 100%; height: auto; }
    body { margin: 0 !important; padding: 0 !important; background-color: #eef2f6; }
    @media only screen and (max-width: 640px) {
      .container { width: 100% !important; border-radius: 0 !important; }
      .pad { padding-left: 20px !important; padding-right: 20px !important; }
      .btn { display: block !important; width: 100% !important; text-align: center !important; margin-bottom: 10px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#eef2f6;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;">

  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Watch LeadPulse AI automate calls, WhatsApp &amp; payments automatically.
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f6;padding:28px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0" class="container" style="width:100%;max-width:640px;background-color:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 16px 40px rgba(15,23,42,0.08);border:1px solid #e2e8f0;">

          <!-- Clean Brand Header -->
          <tr>
            <td class="pad" style="padding:18px 28px;background-color:#050814;border-bottom:1px solid #1e293b;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="padding-right:10px;">
                          <img src="${GLOBAL_AI_LOGO}" alt="${footerCompany}" width="30" height="30" style="width:30px;height:30px;border-radius:7px;object-fit:cover;" />
                        </td>
                        <td>
                          <span style="font-size:14px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">Global AI Ayurrishi</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <a href="${websiteUrl}" target="_blank" style="font-size:11.5px;font-weight:600;color:#93c5fd;text-decoration:none;">globalai.ayurrishi.in &rarr;</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Visual Hero Banner -->
          <tr>
            <td style="padding:0;background-color:#050814;">
              <img src="${heroImgUrl}" alt="LeadPulse AI — Autonomous Business Automation" width="640" style="width:100%;height:auto;display:block;" />
            </td>
          </tr>

          <!-- Minimal Opening -->
          <tr>
            <td class="pad" style="padding:28px 32px 10px 32px;">
              <h2 style="margin:0 0 8px 0;font-size:21px;font-weight:700;color:#0f172a;letter-spacing:-0.02em;">
                Hi Team,
              </h2>
              <p style="margin:0;font-size:14.5px;line-height:1.6;color:#475569;">
                Stop losing leads to delayed follow-ups. <strong style="color:#0f172a;">LeadPulse AI</strong> runs your calling, WhatsApp, and payment reminders automatically.
              </p>
            </td>
          </tr>

          <!-- Visual 4-Step Workflow Infographic -->
          <tr>
            <td style="padding:8px 16px 4px 16px;">
              <img src="${workflowImgUrl}" alt="AI Voice Calling, WhatsApp Flows, Payment Recovery, Smart Dashboard" width="608" style="width:100%;height:auto;display:block;border-radius:10px;" />
            </td>
          </tr>

          <!-- Full-Size Embedded Demo Video (No Black Box) -->
          <tr>
            <td class="pad" style="padding:18px 32px 24px 32px;">
              <div style="font-size:11px;font-weight:700;color:#022ac0;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:10px;">
                Watch Product Demo
              </div>
              <div style="width:100%;aspect-ratio:16/9;border-radius:12px;overflow:hidden;border:1px solid #cbd5e1;background:#0f172a;box-shadow:0 8px 24px rgba(2,42,192,0.12);">
                <video controls playsinline preload="auto" poster="${videoPosterUrl}" width="100%" height="324" style="width:100%;height:100%;min-height:324px;display:block;object-fit:cover;background:#0f172a;">
                  <source src="${videoSrcUrl}#t=1" type="video/mp4" />
                  <a href="${videoPageUrl}" target="_blank">
                    <img src="${videoPosterUrl}" alt="Play LeadPulse AI Demo Video" style="width:100%;height:auto;display:block;" />
                  </a>
                </video>
              </div>
              <div style="text-align:center;margin-top:8px;">
                <a href="${videoPageUrl}" target="_blank" style="font-size:11.5px;color:#64748b;text-decoration:underline;">
                  Video not playing in inbox? Open full-screen walkthrough &rarr;
                </a>
              </div>
            </td>
          </tr>

          <!-- Clean Action Buttons -->
          <tr>
            <td class="pad" style="padding:0 32px 26px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
                <tr>
                  <td align="center" style="padding:20px;">
                    <div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:14px;">
                      Ready to see LeadPulse AI in action?
                    </div>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="padding-right:10px;">
                          <a href="${whatsappHref}" target="_blank" class="btn" style="display:inline-block;padding:12px 24px;background-color:#022ac0;color:#ffffff;font-size:13.5px;font-weight:700;text-decoration:none;border-radius:8px;">
                            Book Demo on WhatsApp
                          </a>
                        </td>
                        <td>
                          <a href="${videoPageUrl}" target="_blank" class="btn" style="display:inline-block;padding:11px 20px;background-color:#ffffff;color:#0f172a;font-size:13.5px;font-weight:600;text-decoration:none;border-radius:8px;border:1px solid #cbd5e1;">
                            Watch Full Video
                          </a>
                        </td>
                      </tr>
                    </table>
                    <div style="margin-top:12px;font-size:12.5px;color:#475569;">
                      Or simply reply <strong style="color:#022ac0;">"DEMO"</strong> to this email.
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Minimal Footer -->
          <tr>
            <td class="pad" style="padding:20px 32px;background-color:#050814;color:#94a3b8;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle">
                    <div style="font-size:13px;font-weight:700;color:#ffffff;">Team LeadPulse AI &middot; ${footerCompany}</div>
                    <div style="font-size:12px;color:#94a3b8;margin-top:4px;">
                      WhatsApp: <a href="${whatsappHref}" style="color:#93c5fd;text-decoration:none;">${whatsappNumber}</a> &nbsp;|&nbsp;
                      Web: <a href="${websiteUrl}" style="color:#93c5fd;text-decoration:none;">globalai.ayurrishi.in</a>
                    </div>
                    <div style="font-size:10.5px;color:#64748b;margin-top:6px;">Reply &ldquo;STOP&rdquo; to opt out of future emails.</div>
                  </td>
                  <td align="right" valign="middle">
                    <img src="${GLOBAL_AI_LOGO}" alt="${footerCompany}" width="32" height="32" style="width:32px;height:32px;border-radius:7px;" />
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildGeneralOutreachTemplateHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#eef2f6;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:36px 14px;background:#eef2f6;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <tr><td style="height:4px;background:#022ac0;"></td></tr>
        <tr><td style="padding:36px 40px;">
          <h2 style="margin:0 0 14px;font-size:22px;font-weight:700;color:#0f172a;">Hi Team,</h2>
          <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:#475569;">
            Open to a 10-minute walkthrough this week? Reply <strong style="color:#0f172a;">"YES"</strong> and we will share two convenient slots.
          </p>
          <div style="border-top:1px solid #e2e8f0;padding-top:16px;font-size:13px;color:#64748b;">
            <strong style="color:#0f172a;">Growth Team</strong>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function buildExecutiveCaseStudyTemplateHtml({
  logoUrl = GLOBAL_AI_LOGO,
  whatsappHref = 'https://wa.me/919310256515?text=DEMO%20-%20LeadPulse%20AI',
  websiteUrl = 'https://globalai.ayurrishi.in/',
  whatsappNumber = '+91 93102 56515',
  footerCompany = 'Global AI Ayurrishi',
} = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#ffffff;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:36px 14px;background:#0a0a0a;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#111111;border:1px solid #27272a;border-radius:14px;overflow:hidden;">
        <tr><td style="padding:22px 32px;border-bottom:1px solid #27272a;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td><img src="${logoUrl}" alt="${footerCompany}" width="32" height="32" style="width:32px;height:32px;border-radius:7px;vertical-align:middle;" /> <span style="font-size:14px;font-weight:700;color:#ffffff;margin-left:8px;vertical-align:middle;">${footerCompany}</span></td>
              <td align="right" style="font-size:11px;color:#a1a1aa;letter-spacing:0.08em;text-transform:uppercase;">Case Study</td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:34px 32px 24px 32px;">
          <div style="font-size:11px;font-weight:700;color:#a1a1aa;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:10px;">Results Report</div>
          <h1 style="margin:0 0 14px;font-size:28px;font-weight:800;line-height:1.2;color:#ffffff;letter-spacing:-0.03em;">3x faster lead follow-ups without hiring more callers.</h1>
          <p style="margin:0 0 22px;font-size:14.5px;line-height:1.65;color:#a1a1aa;">Hi Team, growing businesses replace manual chasing with one autonomous engine covering AI Voice Calling, WhatsApp follow-ups, and automated payment recovery.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #27272a;border-radius:10px;background:#0a0a0a;margin-bottom:24px;">
            <tr>
              <td width="33%" align="center" style="padding:18px 8px;border-right:1px solid #27272a;">
                <div style="font-size:22px;font-weight:800;color:#ffffff;">24/7</div>
                <div style="font-size:11px;color:#a1a1aa;margin-top:4px;">AI Lead Calling</div>
              </td>
              <td width="33%" align="center" style="padding:18px 8px;border-right:1px solid #27272a;">
                <div style="font-size:22px;font-weight:800;color:#ffffff;">&lt;15s</div>
                <div style="font-size:11px;color:#a1a1aa;margin-top:4px;">WhatsApp Reply</div>
              </td>
              <td width="33%" align="center" style="padding:18px 8px;">
                <div style="font-size:22px;font-weight:800;color:#ffffff;">100%</div>
                <div style="font-size:11px;color:#a1a1aa;margin-top:4px;">Auto Reminders</div>
              </td>
            </tr>
          </table>
          <a href="${whatsappHref}" target="_blank" style="display:inline-block;padding:13px 26px;background:#ffffff;color:#000000;font-size:13.5px;font-weight:800;text-decoration:none;border-radius:8px;">Request Live Demo &rarr;</a>
          <p style="margin:18px 0 0;font-size:12.5px;color:#a1a1aa;">Or reply <strong style="color:#ffffff;">"DEMO"</strong> to this email.</p>
        </td></tr>
        <tr><td style="padding:18px 32px;border-top:1px solid #27272a;font-size:12px;color:#71717a;">
          Team LeadPulse AI &middot; ${whatsappNumber} &middot; <a href="${websiteUrl}" style="color:#d4d4d8;text-decoration:none;">globalai.ayurrishi.in</a><br/>
          Reply "STOP" to opt out.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function buildShortFounderTemplateHtml({
  logoUrl = GLOBAL_AI_LOGO,
  whatsappHref = 'https://wa.me/919310256515?text=DEMO%20-%20LeadPulse%20AI',
  whatsappNumber = '+91 93102 56515',
  footerCompany = 'Global AI Ayurrishi',
} = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:28px 16px;background:#ffffff;">
    <tr><td align="center">
      <table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:560px;background:#ffffff;">
        <tr><td style="padding:10px 0;font-size:15px;line-height:1.7;color:#1f2937;">
          <p style="margin:0 0 14px;">Hi Team,</p>
          <p style="margin:0 0 14px;">Quick question — are you losing potential customers because follow-up calls, WhatsApp messages, or payment reminders get delayed?</p>
          <p style="margin:0 0 14px;">We built <strong>LeadPulse AI</strong> to automate all three from one clean dashboard so your team focuses only on closing.</p>
          <p style="margin:0 0 18px;">Open to a quick 2-minute walkthrough video? Simply reply <strong>"DEMO"</strong> or ping us on WhatsApp: <a href="${whatsappHref}" style="color:#022ac0;text-decoration:none;font-weight:600;">${whatsappNumber}</a>.</p>
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:20px;border-top:1px solid #e5e7eb;padding-top:14px;width:100%;">
            <tr>
              <td width="40" valign="middle"><img src="${logoUrl}" alt="${footerCompany}" width="32" height="32" style="width:32px;height:32px;border-radius:6px;display:block;" /></td>
              <td valign="middle" style="padding-left:10px;font-size:13px;color:#374151;line-height:1.4;">
                <strong style="color:#111827;">Team LeadPulse AI</strong><br/>${footerCompany} &middot; globalai.ayurrishi.in
              </td>
            </tr>
          </table>
          <p style="margin:18px 0 0;font-size:11px;color:#9ca3af;">Reply "STOP" if you prefer not to hear from us.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function buildMinimalExecutiveTemplateHtml({
  logoUrl = GLOBAL_AI_LOGO,
  whatsappHref = 'https://wa.me/919310256515?text=DEMO%20-%20LeadPulse%20AI',
  websiteUrl = 'https://globalai.ayurrishi.in/',
  whatsappNumber = '+91 93102 56515',
  footerCompany = 'Global AI Ayurrishi',
} = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:36px 14px;background:#f4f4f5;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">
        <tr><td style="height:3px;background:#09090b;"></td></tr>
        <tr><td style="padding:26px 36px;border-bottom:1px solid #f4f4f5;">
          <img src="${logoUrl}" alt="${footerCompany}" width="28" height="28" style="width:28px;height:28px;border-radius:6px;vertical-align:middle;" />
          <span style="font-size:13.5px;font-weight:700;color:#09090b;margin-left:8px;vertical-align:middle;">${footerCompany}</span>
        </td></tr>
        <tr><td style="padding:34px 36px;">
          <p style="margin:0 0 12px;font-size:11px;font-weight:700;color:#71717a;text-transform:uppercase;letter-spacing:0.08em;">Executive Briefing</p>
          <h2 style="margin:0 0 16px;font-size:25px;font-weight:700;color:#09090b;letter-spacing:-0.025em;line-height:1.25;">Automate follow-ups, WhatsApp &amp; collections in one layer.</h2>
          <p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#3f3f46;">Hi Team,</p>
          <p style="margin:0 0 20px;font-size:14.5px;line-height:1.65;color:#3f3f46;">LeadPulse AI handles AI Voice Calling, instant WhatsApp nurture, and overdue payment reminders automatically—giving management one clean dashboard.</p>
          <a href="${websiteUrl}" target="_blank" style="display:inline-block;padding:12px 22px;background:#09090b;color:#ffffff;font-size:13.5px;font-weight:600;text-decoration:none;border-radius:6px;">Explore Platform &rarr;</a>
          <p style="margin:18px 0 0;font-size:13px;color:#52525b;">WhatsApp: <a href="${whatsappHref}" style="color:#09090b;font-weight:600;text-decoration:none;">${whatsappNumber}</a> &middot; Or reply <strong>"DEMO"</strong></p>
        </td></tr>
        <tr><td style="padding:16px 36px;background:#fafafa;border-top:1px solid #e4e4e7;font-size:11px;color:#71717a;">&copy; ${new Date().getFullYear()} ${footerCompany}. Reply "STOP" to opt out.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function renderVariables(str, vars = {}) {
  if (!str) return '';
  return str
    .replace(/\{\{\s*Company Name\s*\}\}/gi, vars.companyName || 'Your Company')
    .replace(/\{\{\s*First Name\s*\}\}/gi, vars.firstName || 'Team')
    .replace(/\{\{\s*Email\s*\}\}/gi, vars.email || '')
    .replace(/\{\{\s*Custom\s*\}\}/gi, vars.custom || '');
}
