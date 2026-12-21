const request = require('supertest');
const app = require('../server');
const Interaction = require('../models/Interaction');
const {
  connectTestDB,
  clearTestDB,
  closeTestDB,
  seedAndLoginOperator,
} = require('./testHelper');

describe('Leads CRUD, Validation, Search, Interactions & Cascade Delete', () => {
  let token;

  beforeAll(async () => {
    await connectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    const auth = await seedAndLoginOperator(app);
    token = auth.token;
  });

  afterAll(async () => {
    await closeTestDB();
  });

  test('POST /api/leads creates a lead with auto LMS-0001 ID and normalized Indian mobile', async () => {
    const res = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Aarav Verma',
        mobile: '+91 98765-43210',
        email: 'AARAV@Example.com',
        course: 'Full Stack MERN',
        source: 'Google',
        status: 'New',
        remarks: 'Asked for weekend batch timings.',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.lead.leadId).toBe('LMS-0001');
    expect(res.body.data.lead.mobile).toBe('9876543210');
    expect(res.body.data.lead.email).toBe('aarav@example.com');
  });

  test('POST /api/leads rejects invalid Indian mobile numbers with 400', async () => {
    const res = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Invalid Phone Lead',
        mobile: '5123456789', // Starts with 5 (invalid in India)
        course: 'Python',
        source: 'Website',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/leads detects duplicate normalized mobile and returns 409 Conflict', async () => {
    await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Priya Nair',
        mobile: '9810011223',
        course: 'Data Analytics',
        source: 'Instagram',
      });

    const dupRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Priya Duplicate',
        mobile: '098100 11223', // Same number in different format
        course: 'MERN Stack',
        source: 'Referral',
      });

    expect(dupRes.statusCode).toBe(409);
    expect(dupRes.body.success).toBe(false);
    expect(dupRes.body.data.existingLead.leadId).toBe('LMS-0001');
    expect(dupRes.body.data.existingLead.mobile).toBe('9810011223');
  });

  test('GET /api/leads supports search, regex-safe special chars, filters and pagination', async () => {
    const sampleLeads = [
      {
        fullName: 'Rohan Kapoor',
        mobile: '9820011111',
        course: 'C++ DSA',
        source: 'Google',
        status: 'Interested',
      },
      {
        fullName: 'Sneha Mehta',
        mobile: '9820022222',
        course: 'Data Science',
        source: 'Instagram',
        status: 'New',
      },
      {
        fullName: 'Kabir Joshi',
        mobile: '9820033333',
        course: 'C++ DSA',
        source: 'Google',
        status: 'Converted',
      },
    ];

    for (const payload of sampleLeads) {
      await request(app)
        .post('/api/leads')
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
    }

    // 1. Safe regex search with special characters "C++"
    const regexRes = await request(app)
      .get('/api/leads')
      .query({ search: 'C++' })
      .set('Authorization', `Bearer ${token}`);

    expect(regexRes.statusCode).toBe(200);
    expect(regexRes.body.data.count).toBe(2);

    // 2. Multi-field filter (source + status)
    const filterRes = await request(app)
      .get('/api/leads')
      .query({ source: 'Google', status: 'Interested' })
      .set('Authorization', `Bearer ${token}`);

    expect(filterRes.statusCode).toBe(200);
    expect(filterRes.body.data.count).toBe(1);
    expect(filterRes.body.data.leads[0].fullName).toBe('Rohan Kapoor');

    // 3. Pagination check (limit=2, page=2)
    const page2Res = await request(app)
      .get('/api/leads')
      .query({ page: 2, limit: 2 })
      .set('Authorization', `Bearer ${token}`);

    expect(page2Res.statusCode).toBe(200);
    expect(page2Res.body.data.count).toBe(1);
    expect(page2Res.body.data.pagination.totalRecords).toBe(3);
    expect(page2Res.body.data.pagination.totalPages).toBe(2);
    expect(page2Res.body.data.pagination.hasPrevPage).toBe(true);
    expect(page2Res.body.data.pagination.hasNextPage).toBe(false);
  });

  test('Append-only interactions sync parent lead status and cascade-delete with lead', async () => {
    const createRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Neha Gupta',
        mobile: '9871122334',
        course: 'Full Stack MERN',
        source: 'Website',
        status: 'New',
      });

    const leadId = createRes.body.data.lead._id;

    // Log 1st interaction
    const intRes = await request(app)
      .post(`/api/interactions/${leadId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        method: 'Call',
        summary: 'Explained curriculum and fee instalments.',
        response: 'Wants demo class link.',
        statusAfter: 'Interested',
        nextFollowUpDate: '2026-12-28',
      });

    expect(intRes.statusCode).toBe(201);
    expect(intRes.body.data.lead.status).toBe('Interested');

    const interactionId = intRes.body.data.interaction._id;

    // Verify append-only rule: editing or deleting an individual interaction is disallowed
    const putIntRes = await request(app)
      .put(`/api/interactions/${interactionId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ summary: 'Tampered text' });
    expect(putIntRes.statusCode).toBe(404);

    const delIntRes = await request(app)
      .delete(`/api/interactions/${interactionId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delIntRes.statusCode).toBe(404);

    // Fetch lead details & confirm interaction appears in history
    const detailRes = await request(app)
      .get(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.body.data.interactions).toHaveLength(1);

    // Delete lead and verify cascade deletion removes interaction too
    const deleteRes = await request(app)
      .delete(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.body.data.deletedInteractionsCount).toBe(1);

    const remainingInteractions = await Interaction.countDocuments({
      lead: leadId,
    });
    expect(remainingInteractions).toBe(0);
  });
});