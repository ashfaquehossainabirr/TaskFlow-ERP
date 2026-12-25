// Turns the errors Mongoose/MongoDB throw into an answer the user can act on.
// Anything unexpected is logged on the server and reported with the fallback message.
const FIELD_LABELS = { _id: 'id' };
const label = (path) => FIELD_LABELS[path] || path.replace(/([A-Z])/g, ' $1').toLowerCase();

function describeValidation(err) {
  return Object.values(err.errors || {})
    .map((e) => (e.name === 'CastError' ? `Invalid value for ${label(e.path)}` : e.message))
    .join('. ');
}

function sendError(res, err, fallback) {
  if (res.headersSent) return res.end();
  if (err?.name === 'ValidationError') {
    return res.status(400).json({ message: describeValidation(err) || fallback });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({ message: `Invalid value for ${label(err.path)}` });
  }
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    return res.status(409).json({ message: `This ${label(field)} is already in use` });
  }
  console.error(`${fallback}:`, err);
  return res.status(500).json({ message: fallback });
}

module.exports = { sendError };
