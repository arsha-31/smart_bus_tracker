const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema(
  {
    bus: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bus',
      required: true,
    },
    trip: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      default: null,
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lat: {
      type: Number,
      required: [true, 'Latitude is required'],
    },
    lng: {
      type: Number,
      required: [true, 'Longitude is required'],
    },
    speed: {
      type: Number,
      default: 0, // km/h
    },
    heading: {
      type: Number,
      default: 0, // degrees
    },
    accuracy: {
      type: Number,
      default: 0, // meters
    },
  },
  { timestamps: true }
);

// TTL index: auto-delete location history older than 24 hours
locationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model('Location', locationSchema);
