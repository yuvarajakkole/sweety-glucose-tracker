const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const config = require('./config');

const authRoutes = require('./routes/auth');
const readingsRoutes = require('./routes/readings');
const reportsRoutes = require('./routes/reports');
const { SLOTS, MAX_READINGS_PER_DAY, MIN_VALUE, MAX_VALUE } = require('./domain/readings');

const app = express();

app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// The UI needs the slot list and limits; serving them keeps the two in sync.
app.get('/api/meta', (req, res) => {
  res.json({
    slots: SLOTS,
    limits: { maxReadingsPerDay: MAX_READINGS_PER_DAY, minValue: MIN_VALUE, maxValue: MAX_VALUE },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/readings', readingsRoutes);
app.use('/api/reports', reportsRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Not found.' });
});

// In production the built React app is served from the same origin, which keeps
// deployment to one process. In development Vite serves the client instead.
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

module.exports = app;
