const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let app;
let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongoServer.getUri() + 'eventhub';
  app = require('../app');
  const { connect } = require('../db');
  await connect();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

// Test 1: Health check
test('GET /health returns ok', async () => {
  const res = await request(app).get('/health');
  expect(res.statusCode).toBe(200);
  expect(res.body.status).toBe('ok');
});

// Test 2: Get events - empty list
test('GET /events returns empty array initially', async () => {
  const res = await request(app).get('/events');
  expect(res.statusCode).toBe(200);
  expect(Array.isArray(res.body)).toBe(true);
});

// Test 3: Create event
test('POST /events creates a new event', async () => {
  const res = await request(app)
    .post('/events')
    .send({ name: 'Test Event', description: 'A test', date: '2026-12-31' });
  expect(res.statusCode).toBe(201);
  expect(res.body.name).toBe('Test Event');
  expect(res.body._id).toBeDefined();
});

// Test 4: Create event without name fails
test('POST /events without name returns 400', async () => {
  const res = await request(app)
    .post('/events')
    .send({ description: 'No name' });
  expect(res.statusCode).toBe(400);
  expect(res.body.error).toBeDefined();
});

// Test 5: Get events - list has the created event
test('GET /events returns created event', async () => {
  const res = await request(app).get('/events');
  expect(res.statusCode).toBe(200);
  expect(res.body.length).toBeGreaterThan(0);
  expect(res.body[0].name).toBe('Test Event');
});

// Test 6: Register to event
test('POST /events/:id/register adds attendee', async () => {
  const create = await request(app)
    .post('/events')
    .send({ name: 'Register Event' });
  const id = create.body._id;

  const res = await request(app)
    .post(`/events/${id}/register`)
    .send({ name: 'Idan' });
  expect(res.statusCode).toBe(200);
  expect(res.body.message).toBe('registered');
  expect(res.body.attendees).toContain('Idan');
});

// Test 7: Register without name fails
test('POST /events/:id/register without name returns 400', async () => {
  const create = await request(app)
    .post('/events')
    .send({ name: 'Event No Name' });
  const id = create.body._id;

  const res = await request(app)
    .post(`/events/${id}/register`)
    .send({});
  expect(res.statusCode).toBe(400);
});

// Test 8: Get attendees
test('GET /events/:id/attendees returns attendee list', async () => {
  const create = await request(app)
    .post('/events')
    .send({ name: 'Attendees Event' });
  const id = create.body._id;

  await request(app)
    .post(`/events/${id}/register`)
    .send({ name: 'Dana' });

  const res = await request(app).get(`/events/${id}/attendees`);
  expect(res.statusCode).toBe(200);
  expect(res.body.attendees).toContain('Dana');
});

// Test 9: Register to non-existing event returns 404
test('POST /events/invalid-id/register returns 400', async () => {
  const res = await request(app)
    .post('/events/000000000000000000000000/register')
    .send({ name: 'Ghost' });
  expect(res.statusCode).toBe(404);
});

// Test 10: Delete event removes it
test('DELETE /events/:id deletes the event', async () => {
  const create = await request(app)
    .post('/events')
    .send({ name: 'Event To Delete' });
  const id = create.body._id;

  const res = await request(app).delete(`/events/${id}`);
  expect(res.statusCode).toBe(200);
  expect(res.body.message).toBe('deleted');

  const list = await request(app).get('/events');
  const ids = list.body.map((e) => e._id);
  expect(ids).not.toContain(id);
});

// Test 11: Delete non-existing event returns 404
test('DELETE /events/:id for a non-existing event returns 404', async () => {
  const res = await request(app).delete('/events/000000000000000000000000');
  expect(res.statusCode).toBe(404);
  expect(res.body.error).toBeDefined();
});
