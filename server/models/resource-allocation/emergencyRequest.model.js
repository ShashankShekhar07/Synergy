import mongoose from 'mongoose';

const EmergencyRequestSchema = new mongoose.Schema(
  {
    schoolUdiseCode: { type: String, required: true, index: true },
    schoolName: { type: String, required: true },
    location: { type: String, required: true },
    type: {
      type: String,
      enum: ['natural_disaster', 'infrastructure_failure', 'health_emergency', 'other'],
      required: true,
    },
    resourcesNeeded: { type: [String], default: [] },
    description: { type: String, default: '' },
    priority: { type: String, enum: ['critical', 'high', 'medium'], required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'dispatched', 'resolved', 'rejected'],
      default: 'pending',
    },
    statusNote: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const EmergencyRequest = mongoose.model('EmergencyRequest', EmergencyRequestSchema);
