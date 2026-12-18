const mongoose = require("mongoose");

const IncidentSchema = new mongoose.Schema(
  {
    endpoint: {
      type: mongoose.Schema.ObjectId,
      ref: "Endpoint",
      required: true,
    },
    title: {
      type: String,
      required: [true, "Please provide a title"],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
    },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["open", "acknowledged", "resolved"],
      default: "open",
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

IncidentSchema.index({ endpoint: 1, status: 1 });

module.exports = mongoose.model("Incident", IncidentSchema);
