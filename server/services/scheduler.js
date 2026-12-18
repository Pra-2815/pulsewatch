const { pingEndpoint } = require("./healthChecker");
const { Endpoint } = require("../models/Endpoint");
const { HealthCheckLog } = require("../models/HealthCheckLog");

const inProgress = new Set();
const lastChecked = new Map(); // endpointId -> timestamp (ms)
const prevStatus = new Map(); // endpointId -> previous status string

/**
 * Send alert via webhook or console log
 */
const { sendAlert } = require("./notifier");

async function checkEndpoints() {
  const active = await Endpoint.find({ isActive: true });
  const now = Date.now();

  for (const ep of active) {
    const id = ep._id.toString();
    const intervalMs = (ep.interval || 60) * 1000;

    const last = lastChecked.get(id);
    if (!last || now - last >= intervalMs) {
      if (!inProgress.has(id)) {
        inProgress.add(id);
        try {
          // Get previous status (default to 'down' if none)
          const prev = prevStatus.get(id) || "down";

          // Run ping
          await pingEndpoint(ep.url, ep._id);

          // Read latest log to get new status
          const latestLog = await HealthCheckLog.findOne({ endpoint: ep._id }).sort({ checkedAt: -1 });
          const newStatus = latestLog ? latestLog.status : "down";

          // Alert on status transition
          if (prev !== newStatus) {
            if (prev === "up" || prev === "degraded") {
              // Transition to down
              sendAlert(`Endpoint ${ep.name || ep.url} is now down`);
            } else if (newStatus === "up" && prev === "down") {
              // Transition from down to up
              sendAlert(`Endpoint ${ep.name || ep.url} recovered`);
            }
          }

          // Update state
          prevStatus.set(id, newStatus);
          lastChecked.set(id, now);
        } finally {
          inProgress.delete(id);
        }
      }
    }
  }
}

/**
 * Start the health check scheduler (runs every 15 seconds)
 */
function startScheduler() {
  // Immediate run
  checkEndpoints();

  // Periodic run every 15 seconds
  const timer = setInterval(checkEndpoints, 15000);

  // Graceful shutdown on process termination
  process.on("SIGINT", () => {
    clearInterval(timer);
    console.log("Scheduler stopped.");
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    clearInterval(timer);
    console.log("Scheduler stopped.");
    process.exit(0);
  });
}

module.exports = { startScheduler };