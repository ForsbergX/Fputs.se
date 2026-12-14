// ÄNDRA MAIL HÄR. Båda formulären (offert + kontakt) använder den här filen.
// Underscore-namnet gör att Netlify inte kör den som en egen funktion.
//
// Allt formulärmail går till kontakt@fputs.se via Resend.

const CONTACT_EMAIL = "kontakt@fputs.se";
const FROM_EMAIL = "Forsbergs Fönsterputs <kontakt@fputs.se>";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function htmlRow(label, value) {
  return `<p style="font-size:14px;line-height:1.5;margin:0 0 10px;color:#1a1a1a"><span style="color:#6b7280;font-weight:600">${label}: </span>${value}</p>`;
}

function filledRows(pairs) {
  return pairs.filter(([, v]) => {
    const s = String(v == null ? "" : v).trim();
    return s && s !== "0" && s !== "0 st" && s !== "Ej vald";
  });
}

function customerContactBanner(email, telefon) {
  const bits = [];
  if (isValidEmail(email)) {
    const safe = escapeHtml(email.trim());
    bits.push(
      `E-post: <a href="mailto:${safe}" style="color:#16a34a;text-decoration:none">${safe}</a>`
    );
  }
  const tel = String(telefon || "").trim();
  if (tel) {
    bits.push(
      `Telefon: <a href="tel:${escapeHtml(tel)}" style="color:#16a34a;text-decoration:none">${escapeHtml(tel)}</a>`
    );
  }
  if (!bits.length) return "";
  return `<p style="font-size:14px;line-height:1.5;margin:0 0 20px;padding:12px 14px;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;color:#14532d"><strong>Kundens kontakt:</strong> ${bits.join(" · ")}</p>`;
}

function buildText(title, pairs, email, telefon) {
  const lines = [title, ""];
  if (isValidEmail(email)) lines.push("E-post: " + email.trim());
  if (telefon && String(telefon).trim()) lines.push("Telefon: " + String(telefon).trim());
  if (lines.length > 2) lines.push("");
  filledRows(pairs).forEach(([label, value]) => {
    lines.push(label + ": " + String(value).trim());
  });
  lines.push("", "Skickat från fputs.se till kontakt@fputs.se");
  return lines.join("\n");
}

async function sendToKontakt(apiKey, { subject, html, text, replyTo, attachments }) {
  const payload = {
    from: FROM_EMAIL,
    to: [CONTACT_EMAIL],
    subject,
    html,
    text,
  };

  if (isValidEmail(replyTo)) {
    payload.reply_to = replyTo.trim();
  }
  if (attachments && attachments.length) {
    payload.attachments = attachments;
  }

  let lastStatus = 0;
  let lastText = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) return res;
    lastStatus = res.status;
    lastText = await res.text();
    console.error("Resend error:", lastStatus, lastText, "attempt", attempt);
    if (lastStatus < 500 || attempt === 2) break;
  }

  const err = new Error("Kunde inte skicka mail");
  err.status = lastStatus;
  err.body = lastText;
  throw err;
}

// ---- Kvitto till kunden (Tommy 2026-12-14) ----
// Skickas bara om kunden skrivit en giltig e-post. Interna fält och priser visas inte.
const KVITTO_DOLDA = ["Källa", "Uppskattat pris", "Pris före RUT", "E-post", "Vill bli kontaktad via"];
const LOGO_URL = "https://fputs.se/images/logo-forsbergs-mork.png";
const TELEFON_VISNING = "079-346 39 64";
const TELEFON_LANK = "+46793463964";

function buildKvittoHtml(namn, pairs) {
  const fornamn = escapeHtml(String(namn || "").trim().split(/\s+/)[0]);
  const rows = filledRows(pairs.filter(([label]) => !KVITTO_DOLDA.includes(label)))
    .map(([label, v]) => htmlRow(label, escapeHtml(v)))
    .join("");
  return `<!DOCTYPE html><html lang="sv"><head><meta content="text/html; charset=UTF-8" http-equiv="Content-Type"/><meta name="x-apple-disable-message-reformatting"/></head><body style="background-color:#f4f4f5;margin:0;padding:0"><div style="display:none;overflow:hidden;line-height:1px;opacity:0;max-height:0;max-width:0">Tack för din förfrågan, vi svarar alltid inom 24 timmar.</div><table align="center" width="100%" border="0" cellPadding="0" cellSpacing="0" role="presentation" style="background-color:#f4f4f5;padding:32px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><tbody><tr><td><table align="center" width="100%" border="0" cellPadding="0" cellSpacing="0" role="presentation" style="max-width:560px;background-color:#ffffff;border-radius:12px;padding:32px"><tbody><tr><td>`
    + `<img src="${LOGO_URL}" alt="Forsbergs Fönsterputs" width="218" height="40" style="display:block;margin:0 auto 24px;border:0;outline:none;text-decoration:none;height:40px;width:auto;max-width:240px"/>`
    + `<p style="font-size:18px;line-height:1.4;margin:0 0 12px;color:#111111;font-weight:700">Hej ${fornamn}!</p>`
    + `<p style="font-size:15px;line-height:1.6;margin:0 0 8px;color:#1a1a1a">Tack för din förfrågan, den har kommit fram.</p>`
    + `<p style="font-size:15px;line-height:1.6;margin:0 0 24px;color:#1a1a1a"><strong>Vi svarar alltid inom 24 timmar.</strong></p>`
    + (rows
      ? `<hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 20px"/><p style="font-size:13px;line-height:1.5;margin:0 0 12px;color:#6b7280;font-weight:700;text-transform:uppercase;letter-spacing:0.04em">Det här skickade du</p>${rows}`
      : "")
    + `<hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0"/>`
    + `<p style="font-size:14px;line-height:1.6;margin:0;color:#1a1a1a"><strong>Forsbergs Fönsterputs</strong><br/>`
    + `<a href="tel:${TELEFON_LANK}" style="color:#1a1a1a;text-decoration:none">${TELEFON_VISNING}</a> · <a href="mailto:${CONTACT_EMAIL}" style="color:#1a1a1a;text-decoration:none">${CONTACT_EMAIL}</a> · <a href="https://fputs.se" style="color:#1a1a1a;text-decoration:none">fputs.se</a></p>`
    + `<p style="font-size:12px;line-height:1.5;margin:16px 0 0;color:#9ca3af">Du kan svara direkt på det här mejlet.</p>`
    + `</td></tr></tbody></table></td></tr></tbody></table></body></html>`;
}

function buildKvittoText(namn, pairs) {
  const fornamn = String(namn || "").trim().split(/\s+/)[0];
  const lines = [`Hej ${fornamn}!`, "", "Tack för din förfrågan, den har kommit fram.", "Vi svarar alltid inom 24 timmar.", ""];
  const rows = filledRows(pairs.filter(([label]) => !KVITTO_DOLDA.includes(label)));
  if (rows.length) {
    lines.push("Det här skickade du:");
    rows.forEach(([label, value]) => lines.push(label + ": " + String(value).trim()));
    lines.push("");
  }
  lines.push("Forsbergs Fönsterputs", `${TELEFON_VISNING} · ${CONTACT_EMAIL} · fputs.se`);
  return lines.join("\n");
}

// Skickar kvittot. Kastar aldrig: ett misslyckat kvitto får inte stoppa själva förfrågan.
async function sendKvitto(apiKey, { to, namn, pairs }) {
  if (!isValidEmail(to)) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [String(to).trim()],
        reply_to: CONTACT_EMAIL,
        subject: "Tack för din förfrågan – Forsbergs Fönsterputs",
        html: buildKvittoHtml(namn, pairs),
        text: buildKvittoText(namn, pairs),
      }),
    });
    if (!res.ok) console.error("Kvitto-fel:", res.status, await res.text());
  } catch (err) {
    console.error("Kvitto exception:", err);
  }
}

module.exports = {
  CONTACT_EMAIL,
  FROM_EMAIL,
  escapeHtml,
  isValidEmail,
  htmlRow,
  filledRows,
  customerContactBanner,
  buildText,
  sendToKontakt,
  buildKvittoHtml,
  sendKvitto,
};
