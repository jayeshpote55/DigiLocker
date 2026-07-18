const mongoose = require('mongoose');
const crypto = require('crypto');

const documentSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: [
        'Identity',
        'Education',
        'Financial',
        'Property',
        'Insurance',
        'Medical',
        'Vehicle',
        'Other',
      ],
      default: 'Other',
    },
    issuer: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    fileName: String, // stored on-disk name
    originalName: String, // user's original filename
    mimeType: String,
    size: Number, // bytes
    // SHA-256 hash of the file, shown to the user as an integrity/verification stamp
    fileHash: {
      type: String,
      index: true,
    },
    starred: {
      type: Boolean,
      default: false,
    },
    verified: {
      type: Boolean,
      default: true, // every uploaded doc gets a "sealed" integrity stamp in this demo
    },
  },
  { timestamps: true }
);

documentSchema.statics.hashBuffer = function hashBuffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
};

module.exports = mongoose.model('Document', documentSchema);
