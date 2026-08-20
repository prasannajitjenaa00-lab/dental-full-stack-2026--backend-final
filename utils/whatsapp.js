/**
 * Builds a free wa.me deep link with a prefilled message.
 * Architecture is intentionally decoupled so the paid WhatsApp Business API
 * can be swapped in later (see server.js comment) without touching callers.
 */
function buildWhatsappLink(phone, message) {
  const digitsOnly = String(phone || "").replace(/[^\d]/g, "");
  const encoded = encodeURIComponent(message || "");
  return `https://wa.me/${digitsOnly}?text=${encoded}`;
}

function buildShareUrl(base, shareToken, kind) {
  const cleanBase = String(base || "").split(",")[0].trim();
  const host = cleanBase.replace(/\/$/, "");
  const apiPath = host.endsWith("/api") ? host : `${host}/api`;
  return `${apiPath}/share/${kind}/${shareToken}`;
}

module.exports = { buildWhatsappLink, buildShareUrl };
