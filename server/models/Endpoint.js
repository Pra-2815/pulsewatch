const mongoose = require("mongoose");

const EndpointSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please provide a name"],
      trim: true,
      maxlength: 100,
    },
    url: {
      type: String,
      required: [true, "Please provide a URL"],
      trim: true,
    },
    interval: {
      type: Number,
      required: [true, "Please provide a check interval in seconds"],
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Endpoint", EndpointSchema);
