const express = require('express');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { getTeamMemberIds } = require('../utils/teamAccess');
const { getClearedState, filterCleared, clearAll } = require('../utils/notificationClear');
const { parseDay, addDays, today, isValidMonth, monthRange } = require('../utils/dates');
const { sendError } = require('../utils/sendError');
const router = express.Router();

router.use(protect);

// Employees can view their own attendance; admin/manager can view & mark for their team.
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.date) {
      const day = parseDay(req.query.date);
      if (!day) return res.status(400).json({ message: 'Invalid date' });
      filter.date = { $gte: day, $lt: addDays(day, 1) };
    } else if (req.query.month) {
      // 'YYYY-MM'
      if (!isValidMonth(req.query.month)) return res.status(400).json({ message: 'Invalid month' });
      const { start, end } = monthRange(req.query.month);
      filter.date = { $gte: start, $lt: end };
    }
    if (req.query.employee) filter.employee = req.query.employee;

    if (req.user.role === 'employee') {
      filter.employee = req.user._id;
    } else if (req.user.role === 'manager') {
      const teamIds = await getTeamMemberIds(req.user._id);
      teamIds.push(req.user._id);
      if (filter.employee) {
        if (!teamIds.map(String).includes(String(filter.employee))) {
          return res.status(403).json({ message: 'You can only view attendance for your own team' });
        }
      } else {
        filter.employee = { $in: teamIds };
      }
    }

    const records = await Attendance.find(filter).populate('employee', 'name email department').sort({ date: -1 });
    res.json(records);
  } catch (err) {
    sendError(res, err, 'Failed to fetch attendance');
  }
});

router.get('/roster', authorize('admin', 'manager'), async (req, res) => {
  try {
    const filter = { isActive: true };
    if (req.user.role === 'manager') {
      const teamIds = await getTeamMemberIds(req.user._id);
      filter._id = { $in: teamIds };
    }
    const employees = await User.find(filter).select('name email department role').sort({ name: 1 });
    res.json(employees);
  } catch (err) {
    sendError(res, err, 'Failed to fetch roster');
  }
});

// Recent late / half-day / absent records for the notification bell.
// Scoped the same way as GET '/': employees see their own, managers see
// their team (+ self), admins see everyone.
router.get('/alerts', async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 7, 1), 30);
    const since = addDays(today(), 1 - days);

    const filter = {
      date: { $gte: since },
      status: { $in: ['late', 'half-day', 'absent'] },
    };

    if (req.user.role === 'employee') {
      filter.employee = req.user._id;
    } else if (req.user.role === 'manager') {
      const teamIds = await getTeamMemberIds(req.user._id);
      teamIds.push(req.user._id);
      filter.employee = { $in: teamIds };
    }

    const records = await Attendance.find(filter)
      .populate('employee', 'name email department')
      .sort({ date: -1, updatedAt: -1 });

    const clearedState = await getClearedState(req.user._id, 'attendance');
    res.json(filterCleared(records, clearedState).slice(0, 50));
  } catch (err) {
    sendError(res, err, 'Failed to fetch attendance alerts');
  }
});

// Dismiss all attendance alerts currently visible to this user. Recorded in
// the database (per-user) so it persists across devices/sessions, not just
// this browser.
router.post('/alerts/clear', async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 7, 1), 30);
    const since = addDays(today(), 1 - days);

    const filter = {
      date: { $gte: since },
      status: { $in: ['late', 'half-day', 'absent'] },
    };

    if (req.user.role === 'employee') {
      filter.employee = req.user._id;
    } else if (req.user.role === 'manager') {
      const teamIds = await getTeamMemberIds(req.user._id);
      teamIds.push(req.user._id);
      filter.employee = { $in: teamIds };
    }

    const records = await Attendance.find(filter).select('_id updatedAt');
    const result = await clearAll(req.user._id, 'attendance', records);
    res.json({ message: 'Attendance alerts cleared', ...result });
  } catch (err) {
    sendError(res, err, 'Failed to clear attendance alerts');
  }
});

// Mark or update a single day's attendance (upsert).
router.post('/', authorize('admin', 'manager'), async (req, res) => {
  try {
    const { employee, date, status, checkIn, checkOut, notes } = req.body;
    if (!employee || !date) {
      return res.status(400).json({ message: 'Employee and date are required' });
    }
    if (req.user.role === 'manager') {
      const teamIds = (await getTeamMemberIds(req.user._id)).map(String);
      if (!teamIds.includes(String(employee))) {
        return res.status(403).json({ message: 'You can only mark attendance for your own team' });
      }
    }
    const day = parseDay(date);
    if (!day) return res.status(400).json({ message: 'Invalid date' });
    const record = await Attendance.findOneAndUpdate(
      { employee, date: day },
      {
        employee,
        date: day,
        status: Attendance.STATUS_VALUES.includes(status) ? status : 'present',
        checkIn: checkIn || '',
        checkOut: checkOut || '',
        notes: notes || '',
        markedBy: req.user._id,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate('employee', 'name email department');
    res.status(201).json(record);
  } catch (err) {
    sendError(res, err, 'Failed to mark attendance');
  }
});

// Bulk mark attendance for multiple employees on one day, or across a range of
// days at once (e.g. "mark all present" for today, or "set an off day" for a
// week). Accepts either `date` (single day, back-compat) or `dates` (array of
// day strings) plus `entries`: [{ employee, status, notes? }]. `notes` at the
// top level applies to every entry unless the entry has its own. An entry with
// an empty status clears that employee's record for the day.
router.post('/bulk', authorize('admin', 'manager'), async (req, res) => {
  try {
    const { date, dates, entries, notes } = req.body;
    const dateList = Array.isArray(dates) && dates.length > 0 ? dates : date ? [date] : [];
    if (dateList.length === 0 || !Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ message: 'At least one date and one entry are required' });
    }
    let allowedIds = null;
    if (req.user.role === 'manager') {
      allowedIds = (await getTeamMemberIds(req.user._id)).map(String);
    }
    const results = [];
    for (const rawDate of dateList) {
      const day = parseDay(rawDate);
      if (!day) continue;
      for (const entry of entries) {
        if (allowedIds && !allowedIds.includes(String(entry.employee))) continue;
        // An empty status means "not marked": remove the record for that day.
        if (entry.status === '' || entry.status === null) {
          await Attendance.deleteOne({ employee: entry.employee, date: day });
          continue;
        }
        const update = {
          employee: entry.employee,
          date: day,
          status: Attendance.STATUS_VALUES.includes(entry.status) ? entry.status : 'present',
          markedBy: req.user._id,
        };
        // Only touch notes when new ones were sent, so saving a status keeps the existing note.
        const newNotes = entry.notes ?? notes;
        if (newNotes !== undefined) update.notes = newNotes;
        const record = await Attendance.findOneAndUpdate(
          { employee: entry.employee, date: day },
          update,
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        results.push(record);
      }
    }
    res.status(201).json(results);
  } catch (err) {
    sendError(res, err, 'Failed to bulk mark attendance');
  }
});

router.delete('/:id', authorize('admin', 'manager'), async (req, res) => {
  try {
    const record = await Attendance.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Attendance record not found' });
    if (req.user.role === 'manager') {
      const teamIds = (await getTeamMemberIds(req.user._id)).map(String);
      if (!teamIds.includes(String(record.employee))) {
        return res.status(403).json({ message: 'You can only manage attendance for your own team' });
      }
    }
    await record.deleteOne();
    res.json({ message: 'Attendance record deleted' });
  } catch (err) {
    sendError(res, err, 'Failed to delete attendance record');
  }
});

module.exports = router;
