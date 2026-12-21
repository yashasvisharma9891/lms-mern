const request = require('supertest');
const app = require('../server');
const { getISTDateString } = require('../utils/dateHelper');
const {
  connectTestDB,
  clearTestDB,
  closeTestDB,
  seedAndLoginOperator,
} = require('./testHelper');

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Collects binary response streams (.xlsx) into a real Node Buffer for Supertest
const binaryParser = (res, callback) => {
  const chunks = [];
  res.on('data', (chunk) => {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'binary'));
  });
  res.on('end', () => callback(null, Buffer.concat(chunks)));
  res.on('error', (err) => callback(err));
};

describe('IST Follow-ups, Dashboard Aggregation & Reports / Exports APIs', () => {
  let token;
  let yesterdayIST;
  let todayIST;
  let tomorrowIST;

  beforeAll(async () => {
    await connectTestDB();
    const now = Date.now();
    yesterdayIST = getISTDateString(new Date(now - ONE_DAY_MS));
    todayIST = getISTDateString(new Date(now));
    tomorrowIST = getISTDateString(new Date(now + ONE_DAY_MS));
  });

  beforeEach(async () => {
    await clearTestDB();
    const auth = await seedAndLoginOperator(app);
    token = auth.token;
  });

  afterAll(async () => {
    await closeTestDB();
  });

  const seedBucketLeads = async () => {
    const overdueRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Overdue Lead',
        mobile: '9811100001',
        course: 'Data Analytics',
        source: 'Google',
        status: 'Follow-up Scheduled',
        nextFollowUpDate: yesterdayIST,
      });

    const todayRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Today Lead',
        mobile: '9811100002',
        course: 'Full Stack MERN',
        source: 'Instagram',
        status: 'Interested',
        nextFollowUpDate: todayIST,
      });

    const upcomingRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Upcoming Lead',
        mobile: '9811100003',
        course: 'Full Stack MERN',
        source: 'Website',
        status: 'Contacted',
        nextFollowUpDate: tomorrowIST,
      });

    // Converted lead should NEVER appear in active follow-up queues
    const convertedRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Converted Lead',
        mobile: '9811100004',
        course: 'Data Analytics',
        source: 'Google',
        status: 'Converted',
        nextFollowUpDate: todayIST,
      });

    return {
      overdueLead: overdueRes.body.data.lead,
      todayLead: todayRes.body.data.lead,
      upcomingLead: upcomingRes.body.data.lead,
      convertedLead: convertedRes.body.data.lead,
    };
  };

  test('Follow-ups API splits Overdue/Today/Upcoming in IST, excludes Converted, and supports reschedule & complete', async () => {
    const { overdueLead, todayLead } = await seedBucketLeads();

    // 1. Check initial IST buckets
    const listRes = await request(app)
      .get('/api/followups')
      .set('Authorization', `Bearer ${token}`);

    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data.counts.overdue).toBe(1);
    expect(listRes.body.data.counts.today).toBe(1);
    expect(listRes.body.data.counts.upcoming).toBe(1);
    expect(listRes.body.data.counts.totalPending).toBe(3);

    // 2. Reschedule overdue lead to tomorrow -> moves from overdue to upcoming
    const rescheduleRes = await request(app)
      .patch(`/api/followups/${overdueLead._id}/reschedule`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        nextFollowUpDate: tomorrowIST,
        remarks: 'Requested callback tomorrow.',
      });

    expect(rescheduleRes.statusCode).toBe(200);

    // 3. Complete today's follow-up without a new date -> clears from pending queue & logs history
    const completeRes = await request(app)
      .post(`/api/followups/${todayLead._id}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        method: 'Call',
        summary: 'Completed counselling session.',
        response: 'Ready to enrol.',
        statusAfter: 'Converted',
      });

    expect(completeRes.statusCode).toBe(200);
    expect(completeRes.body.data.interaction.summary).toBe(
      'Completed counselling session.'
    );
    expect(completeRes.body.data.lead.nextFollowUpDate).toBeNull();

    // 4. Verify updated counts: 0 overdue, 0 today, 2 upcoming
    const afterRes = await request(app)
      .get('/api/followups')
      .set('Authorization', `Bearer ${token}`);

    expect(afterRes.body.data.counts.overdue).toBe(0);
    expect(afterRes.body.data.counts.today).toBe(0);
    expect(afterRes.body.data.counts.upcoming).toBe(2);
  });

  test('GET /api/dashboard returns accurate $facet KPI cards and all 6 workflow statuses', async () => {
    await seedBucketLeads();

    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.cards.totalLeads).toBe(4);
    expect(res.body.data.cards.convertedLeads).toBe(1);
    expect(res.body.data.cards.conversionRate).toBe(25);
    expect(res.body.data.cards.followUpsPending).toBe(3);
    expect(res.body.data.cards.overdueFollowUps).toBe(1);
    expect(res.body.data.cards.todaysFollowUps).toBe(1);
    expect(res.body.data.cards.upcomingFollowUps).toBe(1);
    expect(res.body.data.statusOverview).toHaveLength(6);
  });

  test('Reports API returns analytics JSON plus downloadable CSV and valid .xlsx Excel files', async () => {
    await seedBucketLeads();

    // 1. Analytics JSON
    const reportRes = await request(app)
      .get('/api/reports')
      .query({ period: 'all' })
      .set('Authorization', `Bearer ${token}`);

    expect(reportRes.statusCode).toBe(200);
    expect(reportRes.body.data.summary.totalLeads).toBe(4);
    expect(reportRes.body.data.summary.convertedLeads).toBe(1);
    expect(reportRes.body.data.summary.conversionPercentage).toBe(25);
    expect(reportRes.body.data.courseWise.length).toBeGreaterThanOrEqual(2);
    expect(reportRes.body.data.sourceWise).toHaveLength(6);

    // 2. CSV Export
    const csvRes = await request(app)
      .get('/api/reports/export/csv')
      .set('Authorization', `Bearer ${token}`);

    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.headers['content-disposition']).toContain('.csv');
    expect(csvRes.text).toContain('Lead ID,Full Name,Mobile');
    expect(csvRes.text).toContain('Overdue Lead');

    // 3. Excel (.xlsx) Binary Export
    const excelRes = await request(app)
      .get('/api/reports/export/excel')
      .set('Authorization', `Bearer ${token}`)
      .buffer(true)
      .parse(binaryParser);

    expect(excelRes.statusCode).toBe(200);
    expect(excelRes.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    expect(excelRes.headers['content-disposition']).toContain('.xlsx');
    expect(Buffer.isBuffer(excelRes.body)).toBe(true);
    // Valid .xlsx files are ZIP archives starting with the "PK" signature
    expect(excelRes.body.slice(0, 2).toString('utf8')).toBe('PK');
  });
});