const express = require("express");
const router = express.Router();
const  Endpoint  = require("../models/Endpoint");
const  HealthCheckLog  = require("../models/HealthCheckLog");
const  Incident  = require("../models/Incident");
const { pingEndpoint } = require("../services/healthChecker");

/**
 * GET /health - returns overall health status
 */
router.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

/**
 * CRUD /endpoints
 * GET /endpoints - list all endpoints
 * POST /endpoints - create new endpoint
 * PATCH /endpoints/:id - update existing endpoint
 * DELETE /endpoints/:id - delete endpoint
 */
router.get("/endpoints", async (req, res) => {
  try {
    const endpoints = await Endpoint.find().sort({ createdAt: -1 });
    res.json({ endpoints });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/endpoints", async (req, res) => {
  const { name, url, interval, isActive } = req.body;
  if (!name || !url) {
    return res.status(400).json({ error: "name and url are required" });
  }
  try {
    const endpoint = await Endpoint.create({
      name,
      url,
      interval: parseInt(interval) || 60,
      isActive: !!isActive,
    });
    res.status(201).json({ id: endpoint._id, name: endpoint.name, url: endpoint.url, interval: endpoint.interval, isActive: endpoint.isActive });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.patch("/endpoints/:id", async (req, res) => {
  const { id } = req.params;
  const { name, url, interval, isActive } = req.body;
  const updates = {};
  if (name !== undefined) updates.name = name;
  if (url !== undefined) updates.url = url;
  if (interval !== undefined) updates.interval = parseInt(interval);
  if (isActive !== undefined) updates.isActive = isActive;

  try {
    const endpoint = await Endpoint.findByIdAndUpdate(
      id,
      { ...updates },
      { new: true }
    );
    if (!endpoint) {
      return res.status(404).json({ error: "Endpoint not found" });
    }
    res.json({ id: endpoint._id, name: endpoint.name, url: endpoint.url, interval: endpoint.interval, isActive: endpoint.isActive });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.delete("/endpoints/:id", async (req, res) => {
  try {
    const endpoint = await Endpoint.findByIdAndDelete(req.params.id);
    if (!endpoint) {
      return res.status(404).json({ error: "Endpoint not found" });
    }
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /endpoints/:id/check - trigger immediate health check for one endpoint
 */
router.post("/endpoints/:id/check", async (req, res) => {
  const { id } = req.params;
  try {
    const endpoint = await Endpoint.findById(id);
    if (!endpoint) {
      return res.status(404).json({ error: "Endpoint not found" });
    }
    
    await pingEndpoint(endpoint.url, id);
    
    res.json({ message: `Triggered check for ${endpoint.name}` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /endpoints/:id/logs - logs for an endpoint
 */
router.get("/endpoints/:id/logs", async (req, res) => {
  const { id } = req.params;
  try {
    const logs = await HealthCheckLog.find({ endpoint: id }).sort({ checkedAt: -1 });
    res.json({ logs });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /incidents - list incidents with 24h uptime %
 */
router.get("/incidents", async (req, res) => {
  try {
    const incidents = await Incident.find({ status: "open" }).sort({ startedAt: 1 });
    
    // Compute 24h uptime percentage per incident
    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    const results = [];
    
    for (const incident of incidents) {
      const endpointId = incident.endpoint;
      
      const logs = await HealthCheckLog.find({
        endpoint: endpointId,
        checkedAt: { $gte: twentyFourHoursAgo }
      });
      
      const totalLogs = logs.length;
      const healthyLogs = logs.filter(l => l.status === "up").length;
      const uptimePct = totalLogs > 0 ? ((healthyLogs / totalLogs) * 100).toFixed(2) : 0;
      
      results.push({
        incident,
        uptimePercentage: uptimePct,
        totalChecks: totalLogs,
        healthyChecks: healthyLogs
      });
    }
    
    res.json({ incidents: results });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;