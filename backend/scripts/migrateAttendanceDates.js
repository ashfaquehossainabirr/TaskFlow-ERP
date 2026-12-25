// Older versions saved attendance at midnight in the SERVER's time zone instead of
// midnight UTC. On a server outside UTC those rows show up on the wrong day.
// This moves them to midnight UTC of the day they were meant for.
//
//   npm run migrate:attendance-dates            shows what would change
//   npm run migrate:attendance-dates -- --apply writes the changes
require('dotenv').config();
const connectDB = require('../config/db');
const Attendance = require('../models/Attendance');

const DAY_MS = 24 * 60 * 60 * 1000;

const run = async () => {
  const apply = process.argv.includes('--apply');
  await connectDB();
  const records = await Attendance.find().select('employee date').lean();
  // Local midnight is always at or before the intended UTC midnight, so round up.
  const shifted = records.filter((r) => r.date.getTime() % DAY_MS !== 0);

  let moved = 0;
  let skipped = 0;
  for (const record of shifted) {
    const date = new Date(Math.ceil(record.date.getTime() / DAY_MS) * DAY_MS);
    const newer = await Attendance.exists({ employee: record.employee, date });
    if (newer) {
      // Never overwrite: this day already has a correct record.
      skipped += 1;
      console.log(`Skipped ${record._id}: ${date.toISOString().slice(0, 10)} already has a record for this employee.`);
      continue;
    }
    if (apply) await Attendance.updateOne({ _id: record._id }, { date });
    moved += 1;
  }

  console.log(`${records.length} attendance records checked, ${shifted.length} on a shifted date.`);
  console.log(`${apply ? 'Moved' : 'Would move'} ${moved}, skipped ${skipped}.`);
  if (!apply && moved > 0) console.log('Nothing was changed. Run again with "-- --apply" to write the changes.');
  process.exit(0);
};

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
