const ALERT_WEBHOOK_URL = process.env.ALERT_WEBHOOK_URL;

/**
 * Send an alert via webhook (if configured) or fall back to console log.
 * @param {string} message - The alert message
 */
async function sendAlert(message) {
  const payload = {
    text: `[PulseWatch] ${message}`,
    timestamp: new Date().toISOString(),
  };

  // If no webhook URL, just log to console
  if (!ALERT_WEBHOOK_URL) {
    console.log("[ALERT]", payload.text);
    return;
  }

  try {
    const res = await fetch(ALERT_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[ALERT] Webhook failed:", res.status, text);
    }
  } catch (err) {
    console.error("[ALERT] Webhook error:", err.message);
  }
}

module.exports = { sendAlert };