const express = require('express');
const fs = require('fs');
const path = require('path');
const { body, validationResult } = require('express-validator');
const Document = require('../models/Document');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.use(protect);

// @route  GET /api/documents  (list + search + filter)
router.get('/', async (req, res) => {
  try {
    const { q, category, starred } = req.query;
    const filter = { owner: req.user._id };

    if (category && category !== 'All') filter.category = category;
    if (starred === 'true') filter.starred = true;
    if (q) {
      filter.$or = [
        { title: { $regex: q, $options: 'i' } },
        { issuer: { $regex: q, $options: 'i' } },
        { notes: { $regex: q, $options: 'i' } },
      ];
    }

    const docs = await Document.find(filter).sort({ createdAt: -1 });
    res.json({ documents: docs });
  } catch (err) {
    res.status(500).json({ message: 'Could not load documents.', error: err.message });
  }
});

// @route  GET /api/documents/stats
router.get('/stats', async (req, res) => {
  try {
    const owner = req.user._id;
    const [total, byCategory, storageAgg] = await Promise.all([
      Document.countDocuments({ owner }),
      Document.aggregate([
        { $match: { owner } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
      Document.aggregate([
        { $match: { owner } },
        { $group: { _id: null, totalBytes: { $sum: '$size' } } },
      ]),
    ]);

    res.json({
      total,
      byCategory,
      totalBytes: storageAgg[0]?.totalBytes || 0,
    });
  } catch (err) {
    res.status(500).json({ message: 'Could not load stats.', error: err.message });
  }
});

// @route  POST /api/documents  (upload)
router.post(
  '/',
  upload.single('file'),
  [
    body('title').trim().notEmpty().withMessage('Document title is required'),
    body('category').optional().trim(),
  ],
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Please attach a file to upload.' });
      }

      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ message: errors.array()[0].msg });
      }

      const buffer = fs.readFileSync(req.file.path);
      const fileHash = Document.hashBuffer(buffer);

      const doc = await Document.create({
        owner: req.user._id,
        title: req.body.title,
        category: req.body.category || 'Other',
        issuer: req.body.issuer || '',
        notes: req.body.notes || '',
        fileName: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        fileHash,
      });

      res.status(201).json({ document: doc });
    } catch (err) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(500).json({ message: 'Upload failed.', error: err.message });
    }
  }
);

// @route  PATCH /api/documents/:id/star
router.patch('/:id/star', async (req, res) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, owner: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Document not found.' });

    doc.starred = !doc.starred;
    await doc.save();
    res.json({ document: doc });
  } catch (err) {
    res.status(500).json({ message: 'Could not update document.', error: err.message });
  }
});

// @route  GET /api/documents/:id/download
router.get('/:id/download', async (req, res) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, owner: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Document not found.' });

    const filePath = path.join(__dirname, '..', 'uploads', doc.fileName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File missing from storage.' });
    }

    res.download(filePath, doc.originalName);
  } catch (err) {
    res.status(500).json({ message: 'Download failed.', error: err.message });
  }
});

// @route  GET /api/documents/:id/preview  (inline view, for images/pdf)
router.get('/:id/preview', async (req, res) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, owner: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Document not found.' });

    const filePath = path.join(__dirname, '..', 'uploads', doc.fileName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File missing from storage.' });
    }

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', 'inline');
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    res.status(500).json({ message: 'Preview failed.', error: err.message });
  }
});

// @route  DELETE /api/documents/:id
router.delete('/:id', async (req, res) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, owner: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Document not found.' });

    const filePath = path.join(__dirname, '..', 'uploads', doc.fileName);
    fs.unlink(filePath, () => {});
    await doc.deleteOne();

    res.json({ message: 'Document deleted.' });
  } catch (err) {
    res.status(500).json({ message: 'Delete failed.', error: err.message });
  }
});

module.exports = router;
