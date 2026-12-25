const express = require('express');
const Task = require('../models/Task');
const { protect } = require('../middleware/auth');
const { getTeamMemberIds } = require('../utils/teamAccess');
const { getClearedState, filterCleared, clearAll } = require('../utils/notificationClear');
const { addDays, today } = require('../utils/dates');
const { sendError } = require('../utils/sendError');
const router = express.Router();

router.use(protect);

const THRESHOLD_DAYS = 3;
const MAX_ALERTS = 20;

// Same scoping as the rest of the app: employees see their own assigned
// tasks, managers see their team's, admins see everyone's.
async function scopeToUser(req) {
  if (req.user.role === 'admin') return {};
  if (req.user.role === 'manager') {
    const teamIds = await getTeamMemberIds(req.user._id);
    return { assignedTo: { $in: teamIds } };
  }
  return { assignedTo: req.user._id };
}

async function findUpcomingDeadlines(req) {
  const filter = await scopeToUser(req);
  filter.deadline = { $lte: addDays(today(), THRESHOLD_DAYS) };
  filter.status = { $nin: ['delivered', 'cancelled'] };
  return Task.find(filter)
    .populate('assignedTo', 'name email department')
    .populate('project', 'name status')
    .sort({ deadline: 1 });
}

// Dashboard deadline-notification feed (distinct from /tasks/deadlines/upcoming,
// which the Deadline Watch page uses and always shows the full unfiltered list).
router.get('/deadline-alerts', async (req, res) => {
  try {
    const tasks = await findUpcomingDeadlines(req);
    const clearedState = await getClearedState(req.user._id, 'deadline');
    // Limit after filtering, otherwise 20 cleared alerts would hide every newer one.
    res.json(filterCleared(tasks, clearedState).slice(0, MAX_ALERTS));
  } catch (err) {
    sendError(res, err, 'Failed to fetch deadline alerts');
  }
});

// Dismiss all deadline alerts currently visible to this user. Persisted in
// the database so it stays cleared across devices/sessions.
router.post('/deadline-alerts/clear', async (req, res) => {
  try {
    const tasks = await findUpcomingDeadlines(req);
    const result = await clearAll(req.user._id, 'deadline', tasks);
    res.json({ message: 'Deadline alerts cleared', ...result });
  } catch (err) {
    sendError(res, err, 'Failed to clear deadline alerts');
  }
});

module.exports = router;
