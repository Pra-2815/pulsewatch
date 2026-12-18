const HealthCheckLog  = require("../models/HealthCheckLog");
const  Endpoint  = require("../models/Endpoint");
const Incident  = require("../models/Incident");

const CHECK_TIMEOUT_MS = 10000; // 10 seconds

/**
 * Ping a single endpoint URL and return status info
 * @param {string} url - The endpoint URL to ping
 * @param {string} endpointId - The MongoDB _id of the Endpoint document
 * @returns {Promise<Object>} - Status info including success, responseTime, statusCode
 */
async function pingEndpoint(url, endpointId) {
  const startTime = Date.now();
  let statusCode = 0;
  let responseTime = 0;
  let success = false;
  let status = "down";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
    
    const response = await fetch(url, {
      signal: controller.signal,
      method: "GET",
      headers: {
        "Accept": "application/json",
      }
    });
    
    clearTimeout(timeout);
    statusCode = response.status;
    responseTime = Date.now() - startTime;
    
    if (response.ok) {
      success = true;
      status = "up";
      
      if (responseTime > 5000) {
        status = "degraded";
      }
    } else {
      success = false;
      status = "down";
    }
  } catch (error) {
    // Timeout or network error — keep status as "down"
    status = "down";
  }

  // Save HealthCheckLog
  await HealthCheckLog.create({
    endpoint: endpointId,
    status: status,
    responseTime: responseTime,
    statusCode: statusCode,
    checkedAt: new Date()
  });

  // Update Endpoint status
  const endpointStatusMap = {
    up: "healthy",
    degraded: "degraded",
    down: "down"
  };
  
  await Endpoint.findByIdAndUpdate(
    endpointId,
    { 
      status: endpointStatusMap[status],
      lastChecked: new Date()
    }
  );

  // Handle Incident auto-open/resolve
  const incident = await Incident.findOne({
    endpoint: endpointId,
    status: "open",
  });

  const isHealthy = status === "up";
  
  if (isHealthy && incident) {
    // Auto-resolve the open incident when endpoint is now healthy
    await Incident.findOneAndUpdate(
      { _id: incident._id },
      { 
        status: "resolved",
        resolvedAt: new Date()
      }
    );
  } else if (!isHealthy && !incident) {
    // Auto-open an incident when endpoint is down and none is open
    await Incident.create({
      endpoint: endpointId,
      title: `Endpoint is down: ${url}`,
      description: `Endpoint ${url} failed health check`,
      severity: "high",
      status: "open",
      startedAt: new Date()
    });
  }

  return {
    success,
    status,
    responseTime,
    statusCode,
    endpointId
  };
}

/**
 * Main health checker function that iterates through all endpoints
 */
async function checkAllEndpoints() {
  console.log("Starting health check...");
  
  // Get all active endpoints
  const endpoints = await Endpoint.find({ isActive: true });
  
  for (const endpoint of endpoints) {
    try {
      await pingEndpoint(endpoint.url, endpoint._id);
      console.log(`Checked ${endpoint.name}: ${endpoint.status}`);
    } catch (error) {
      console.error(`Error checking ${endpoint.name}:`, error.message);
    }
  }
  
  console.log("Health check completed.");
}

/**
 * Export a function to start the scheduler
 */
function startScheduler() {
  // Check all endpoints every 5 minutes
  const intervalMs = 5 * 60 * 1000; // 5 minutes
  
  // Run once immediately
  checkAllEndpoints();
  
  // Then schedule periodic runs
  const scheduler = setInterval(() => {
    checkAllEndpoints();
  }, intervalMs);
  
  // Return the interval ID in case we need to stop it later
  return scheduler;
}

// Export functions
module.exports = {
  pingEndpoint,
  checkAllEndpoints,
  startScheduler
};