require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const { connect } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

const eventSchema = new mongoose.Schema({
  name:        { type: String, required: true },
  description: { type: String, default: '' },
  date:        { type: String, default: '' },
  attendees:   { type: [String], default: [] },
  createdAt:   { type: Date, default: Date.now },
});
const Event = mongoose.model('Event', eventSchema);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/events', async (req, res) => {
  const events = await Event.find();
  res.json(events);
});

app.post('/events', async (req, res) => {
  const { name, description, date } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const event = await Event.create({ name, description, date });
  res.status(201).json(event);
});

app.post('/events/:id/register', async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const event = await Event.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { attendees: name } },
    { new: true }
  );
  if (!event) return res.status(404).json({ error: 'event not found' });
  res.json({ message: 'registered', attendees: event.attendees });
});

app.delete('/events/:id', async (req, res) => {
  const event = await Event.findByIdAndDelete(req.params.id);
  if (!event) return res.status(404).json({ error: 'event not found' });
  res.json({ message: 'deleted' });
});

app.get('/events/:id/attendees', async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ error: 'event not found' });
  res.json({ attendees: event.attendees });
});

if (require.main === module) {
  connect().then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  }).catch(err => {
    console.error('DB connection failed:', err);
    process.exit(1);
  });
}

module.exports = app;
