// Branded email layout for Autoparts.co.zm.
// Table-based, mobile-responsive, inline styles (email-client safe).
// Brand: ink navy #0f172a, brand orange #ea580c, blue accent #1d6ff2.
import "server-only";
import { siteUrl } from "./providers";
import type { LayoutInput } from "./render";

const NAVY = "#0f172a";
const ORANGE = "#ea580c";
const INK = "#334155";
const MUTED = "#64748b";
const BORDER = "#e2e8f0";
const BG = "#f1f5f9";

export function wrapBrandedEmail(input: LayoutInput): string {
  const site = siteUrl();
  const logoUrl = `${site}/logo-ink.png?v=5`;
  const supportEmail = input.vars.support_email || "support@autoparts.co.zm";
  const unsubscribeUrl = input.vars.unsubscribe_url;
  const year = new Date().getFullYear();
  const isMarketing = input.category === "MARKETING";

  const fieldsHtml =
    input.fields && input.fields.length > 0
      ? `<tr><td style="padding:0 32px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid ${BORDER};border-radius:10px;border-collapse:separate;border-spacing:0;">
        ${input.fields
          .map(([k, v], i) => {
            const last = i === input.fields!.length - 1;
            const bb = last ? "" : `border-bottom:1px solid ${BORDER};`;
            return `<tr>
          <td style="padding:9px 16px;font-size:12px;color:${MUTED};white-space:nowrap;width:40%;${bb}">${k}</td>
          <td style="padding:9px 16px;font-size:13px;font-weight:600;color:${NAVY};${bb}">${v}</td>
        </tr>`;
          })
          .join("")}
      </table>
    </td></tr>`
      : "";

  const ctaHtml =
    input.ctaText && input.ctaUrl
      ? `<tr><td style="padding:0 32px 26px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="border-radius:10px;background:${ORANGE};">
          <a href="${input.ctaUrl}" style="display:inline-block;padding:12px 26px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">${input.ctaText}</a>
        </td>
      </tr></table>
    </td></tr>`
      : "";

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>${input.heading}</title>
  <style type="text/css">
    body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
    table,td{mso-table-lspace:0pt;mso-table-rspace:0pt;}
    img{border:0;height:auto;line-height:100%;outline:none;text-decoration:none;}
    body{margin:0;padding:0;width:100%!important;background-color:${BG};}
    a{color:${ORANGE};}
    @media only screen and (max-width:620px){
      .container{width:100%!important;max-width:100%!important;}
      .px{padding-left:20px!important;padding-right:20px!important;}
      .h1{font-size:22px!important;}
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${BG};font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;font-size:1px;color:${BG};max-height:0;overflow:hidden;">${input.preheader || ""}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${BG};">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background-color:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 1px 3px rgba(15,23,42,0.10);">
        <!-- header -->
        <tr><td class="px" style="padding:22px 32px;border-bottom:1px solid ${BORDER};">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td align="left" style="vertical-align:middle;">
              <a href="${site}" target="_blank"><img src="${logoUrl}" alt="Autoparts.co.zm" width="160" height="29" style="display:block;width:160px;height:29px;" /></a>
            </td>
            <td align="right" style="vertical-align:middle;font-size:11px;color:${MUTED};letter-spacing:0.4px;">ZAMBIA'S AUTOMOTIVE<br />MARKETPLACE</td>
          </tr></table>
        </td></tr>
        <!-- heading -->
        <tr><td class="px" style="padding:26px 32px 10px;">
          <h1 class="h1" style="margin:0;font-size:24px;line-height:1.25;font-weight:800;color:${NAVY};">${input.heading}</h1>
        </td></tr>
        <!-- body -->
        <tr><td class="px" style="padding:4px 32px 8px;font-size:14px;line-height:1.65;color:${INK};">
          ${input.bodyHtml}
        </td></tr>
        ${fieldsHtml}
        ${ctaHtml}
        <!-- divider -->
        <tr><td class="px" style="padding:0 32px;"><div style="border-top:1px solid ${BORDER};"></div></td></tr>
        <!-- help strip -->
        <tr><td class="px" style="padding:16px 32px;font-size:12px;color:${MUTED};">
          Need help? Contact <a href="mailto:${supportEmail}" style="color:${ORANGE};text-decoration:none;font-weight:600;">${supportEmail}</a>
          or visit <a href="${site}/p/contact" style="color:${ORANGE};text-decoration:none;">our support page</a>.
        </td></tr>
      </table>
      <!-- footer -->
      <table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;">
        <tr><td class="px" style="padding:20px 32px;font-size:11px;line-height:1.7;color:${MUTED};text-align:left;">
          <p style="margin:0 0 8px;">
            <a href="${site}/spare-parts" style="color:${MUTED};text-decoration:underline;">Spare Parts</a> &nbsp;·&nbsp;
            <a href="${site}/breaking-yards" style="color:${MUTED};text-decoration:underline;">Breaking Yards</a> &nbsp;·&nbsp;
            <a href="${site}/request-a-part" style="color:${MUTED};text-decoration:underline;">Request a Part</a> &nbsp;·&nbsp;
            <a href="${site}/pricing" style="color:${MUTED};text-decoration:underline;">Pricing</a>
          </p>
          <p style="margin:0 0 8px;">&copy; ${year} Autoparts.co.zm. All rights reserved. This message was sent to you because you have an account on Autoparts.co.zm.</p>
          <p style="margin:0 0 8px;">Autoparts.co.zm Ltd, Lusaka, Zambia. Currency: Zambian Kwacha (ZMW). This email and any attachments are confidential.</p>
          ${isMarketing && unsubscribeUrl ? `<p style="margin:0;"><a href="${unsubscribeUrl}" style="color:${MUTED};text-decoration:underline;">Unsubscribe from marketing emails</a> - you will still receive essential account and transactional emails.</p>` : `<p style="margin:0;">This is an essential account / transactional message and is not affected by marketing preferences.</p>`}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
