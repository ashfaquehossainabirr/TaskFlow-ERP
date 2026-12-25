const express = require('express');
const Note = require('../models/Note');
const { protect } = require('../middleware/auth');
const { escapeRegex } = require('../utils/escapeRegex');
const { sendError } = require('../utils/sendError');
const router = express.Router();
router.use(protect);
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    const query = {
      owner: req.user._id,
    };
    if (search) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [
        {
          title: regex,
        },
        {
          content: regex,
        },
      ];
    }
    const notes = await Note.find(query).sort({
      pinned: -1,
      updatedAt: -1,
    });
    res.json(notes);
  } catch (err) {
    sendError(res, err, 'Failed to fetch notes');
  }
});
router.get('/:id', async (req, res) => {
  try {
    const note = await Note.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!note)
      return res.status(404).json({
        message: 'Note not found',
      });
    res.json(note);
  } catch (err) {
    sendError(res, err, 'Failed to fetch note');
  }
});
router.post('/', async (req, res) => {
  try {
    const { title, content, color, pinned } = req.body;
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({
        message: 'Title is required',
      });
    }
    const note = await Note.create({
      title: title.trim(),
      content: content || '',
      color: Note.COLOR_VALUES.includes(color) ? color : 'default',
      pinned: Boolean(pinned),
      owner: req.user._id,
    });
    res.status(201).json(note);
  } catch (err) {
    sendError(res, err, 'Failed to create note');
  }
});
router.put('/:id', async (req, res) => {
  try {
    const note = await Note.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!note)
      return res.status(404).json({
        message: 'Note not found',
      });
    const { title, content, color, pinned } = req.body;
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim())
        return res.status(400).json({
          message: 'Title is required',
        });
      note.title = title.trim();
    }
    if (content !== undefined) note.content = content;
    if (color !== undefined && Note.COLOR_VALUES.includes(color)) note.color = color;
    if (pinned !== undefined) note.pinned = Boolean(pinned);
    await note.save();
    res.json(note);
  } catch (err) {
    sendError(res, err, 'Failed to update note');
  }
});
router.delete('/:id', async (req, res) => {
  try {
    const note = await Note.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!note)
      return res.status(404).json({
        message: 'Note not found',
      });
    await note.deleteOne();
    res.json({
      message: 'Note deleted successfully',
    });
  } catch (err) {
    sendError(res, err, 'Failed to delete note');
  }
});
module.exports = router;
