// Netlify Function: offertformuläret → Resend → kontakt@fputs.se
// Mailadress ändras i _resend-mail.js (samma mapp).
// Ingen npm-dependency (fetch finns inbyggt i Netlify Functions Node 18+).

const {
  escapeHtml,
  htmlRow,
  filledRows,
  customerContactBanner,
  buildText,
  sendToKontakt,
  sendKvitto,
} = require("./_resend-mail");

const TEMPLATE = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd"><html dir="ltr" lang="sv"><head><meta content="text/html; charset=UTF-8" http-equiv="Content-Type"/><meta name="x-apple-disable-message-reformatting"/></head><body style="background-color:#f4f4f5;margin:0;padding:0"><div style="display:none;overflow:hidden;line-height:1px;opacity:0;max-height:0;max-width:0" data-skip-in-text="true">Ny offertförfrågan från %%NAMN%%</div><table border="0" width="100%" cellPadding="0" cellSpacing="0" role="presentation" align="center"><tbody><tr><td style="background-color:#f4f4f5;font-family:Montserrat, Arial, sans-serif;margin:0;padding:24px 0"><table align="center" width="100%" border="0" cellPadding="0" cellSpacing="0" role="presentation" style="max-width:560px;background-color:#ffffff;border-radius:12px;padding:32px"><tbody><tr style="width:100%"><td><img src="https://fputs.se/images/logo-forsbergs-mork.png" alt="Forsbergs Fönsterputs" width="218" height="40" style="display:block;margin:0 auto 20px;border:0;outline:none;text-decoration:none;height:40px;width:auto;max-width:240px"/><table align="center" width="100%" border="0" cellPadding="0" cellSpacing="0" role="presentation" style="border-bottom:3px solid #16a34a;padding-bottom:16px;margin-bottom:20px"><tbody><tr><td><h1 style="font-size:20px;margin:0;color:#111827">Ny offertförfrågan</h1><p style="font-size:13px;line-height:24px;margin:4px 0 0;color:#6b7280">Forsbergs Fönsterputs – fputs.se</p></td></tr></tbody></table>%%BANNER%%%%ROWS%%<hr style="width:100%;border:none;border-top:1px solid #eaeaea;margin:24px 0;border-color:#e5e7eb"/><p style="font-size:12px;line-height:24px;color:#9ca3af;margin:0">Skickat automatiskt från offertformuläret på <a href="https://fputs.se" style="color:#16a34a;text-decoration-line:none" target="_blank">fputs.se</a> till kontakt@fputs.se</p></td></tr></tbody></table></td></tr></tbody></table></body></html>`;

// Bilder från formuläret (max 3 JPEG, base64). Ogiltiga eller för stora bilder hoppas över.
function cleanAttachments(bilder) {
  if (!Array.isArray(bilder)) return [];
  let total = 0;
  const out = [];
  for (const b of bilder.slice(0, 3)) {
    if (!b || typeof b.content !== "string" || !/^[A-Za-z0-9+/=]+$/.test(b.content)) continue;
    const size = Math.floor(b.content.length * 0.75);
    if (total + size > 4.5 * 1024 * 1024) break;
    total += size;
    out.push({ filename: "bild-" + (out.length + 1) + ".jpg", content: b.content });
  }
  return out;
}

function fieldPairs(fields) {
  return [
    ["Källa", fields.kalla],
    ["Namn", fields.namn],
    ["Telefon", fields.telefon],
    ["Adress", fields.adress],
    ["Typ", fields.bostadstyp],
    ["Lägenhetsstorlek", fields.lagenhetsstorlek],
    ["Antal fönster", fields.antal_fonster],
    ["Balkongrutor", fields.antal_balkongrutor],
    ["Balkong golv till tak", fields.balkong_golv_till_tak],
    ["Balkong räcke till tak", fields.balkong_racke_till_tak],
    ["Antal solpaneler", fields.antal_paneler],
    ["Beställning", fields.kalkyl],
    ["Spröjs", fields.sprojs],
    ["Spröjs-typ", fields.sprojs_typ],
    ["Antal spröjsfönster", fields.sprojs_antal],
    ["Platsbesök", fields.platsbesok],
    ["Uppskattat pris", fields.uppskattat_pris],
    ["Pris före RUT", fields.pris_fore_rut],
    ["Önskad tid", fields.onskad_tid],
    ["Önskat datum 1", fields.onskat_datum_1],
    ["Önskat datum 2", fields.onskat_datum_2],
    ["Helgjobb", fields.jobbhelg],
    ["E-post", fields.email],
    ["Vill bli kontaktad via", fields.kontakt_via],
    ["Meddelande", fields.meddelande],
    ["Bilder", fields.antal_bilder],
  ];
}

function buildHtml(fields) {
  const rows = filledRows(fieldPairs(fields))
    .map(([label, v]) => htmlRow(label, escapeHtml(v)))
    .join("");

  return TEMPLATE.replace("%%NAMN%%", escapeHtml(fields.namn))
    .replace("%%BANNER%%", customerContactBanner(fields.email, fields.telefon))
    .replace("%%ROWS%%", rows);
}

exports.handler = async function (event) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: "Method Not Allowed" };
  }

  let fields;
  try {
    fields = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Ogiltig data" }) };
  }

  // Adress behövs inte för "Annat / fråga" från kontaktsidan, och inte från startsidans
  // enkla formulär som saknar adressfält (Tommy 2026-10-23)
  const adressKravs = "adress" in fields && fields.bostadstyp !== "Annat / fråga";
  if (!fields.namn || !fields.telefon || (adressKravs && !fields.adress)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Obligatoriska fält saknas" }) };
  }

  const attachments = cleanAttachments(fields.bilder);
  delete fields.bilder;
  fields.antal_bilder = attachments.length ? attachments.length + " st bifogade" : "";

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY saknas i miljövariabler");
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Serverfel" }) };
  }

  const source = String(fields.kalla || "").trim();
  const subject = source
    ? `${source} – ${fields.namn}`
    : `Ny offertförfrågan – ${fields.namn}`;

  try {
    await sendToKontakt(apiKey, {
      subject,
      html: buildHtml(fields),
      text: buildText("Ny offertförfrågan", fieldPairs(fields), fields.email, fields.telefon),
      replyTo: fields.email,
      attachments,
    });
    await sendKvitto(apiKey, { to: fields.email, namn: fields.namn, pairs: fieldPairs(fields) });
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error("send-email exception:", err);
    return { statusCode: 502, headers, body: JSON.stringify({ error: "Kunde inte skicka mail" }) };
  }
};
