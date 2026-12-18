const mongoose = require("mongoose");

const HealthCheckLogSchema = new mongoose.Schema(
  {
    endpoint: {
      type: mongoose.Schema.ObjectId,
      ref: "Endpoint",
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["up", "down", "degraded"],
    },
    responseTime: {
      type: Number,
    },
    statusCode: {
      type: Number,
    },
    checkedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

HealthCheckLogSchema.index({ endpoint: 1, checkedAt: -1 });

module.exports = mongoose.model("HealthCheckLog", HealthCheckLogSchema);
