const request = require('supertest');
const app = require('../server');
const User = require('../models/User');
const {
  TEST_OPERATOR,
  connectTestDB,
  clearTestDB,
  closeTestDB,
  seedAndLoginOperator,
} = require('./testHelper');

describe('Authentication, Health & Security APIs', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  test('GET /api/health returns 200 OK', async () => {
    const res = await request(app).get('/api/health');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('OK');
  });

  test('POST /api/auth/register returns 404 (public registration is disabled)', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'hacker',
      password: 'Password@123',
    });

    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/auth/login authenticates the single operator and returns JWT', async () => {
    await User.create(TEST_OPERATOR);

    const res = await request(app).post('/api/auth/login').send({
      username: TEST_OPERATOR.username,
      password: TEST_OPERATOR.password,
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.username).toBe(TEST_OPERATOR.username);
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('POST /api/auth/login rejects wrong password with 401', async () => {
    await User.create(TEST_OPERATOR);

    const res = await request(app).post('/api/auth/login').send({
      username: TEST_OPERATOR.username,
      password: 'WrongPassword@999',
    });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/auth/login blocks MongoDB NoSQL injection payloads', async () => {
    await User.create(TEST_OPERATOR);

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        username: { $ne: '' },
        password: { $ne: '' },
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/auth/me blocks unauthenticated access and succeeds with valid JWT', async () => {
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.statusCode).toBe(401);

    const { token } = await seedAndLoginOperator(app);

    const authRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(authRes.statusCode).toBe(200);
    expect(authRes.body.data.user.username).toBe(TEST_OPERATOR.username);
  });

  test('PUT /api/auth/change-password updates operator password cleanly', async () => {
    const { token } = await seedAndLoginOperator(app);
    const updatedPassword = 'BrandNewPassword@456';

    const changeRes = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: TEST_OPERATOR.password,
        newPassword: updatedPassword,
      });

    expect(changeRes.statusCode).toBe(200);
    expect(changeRes.body.success).toBe(true);

    // Old password should now fail
    const oldLogin = await request(app).post('/api/auth/login').send({
      username: TEST_OPERATOR.username,
      password: TEST_OPERATOR.password,
    });
    expect(oldLogin.statusCode).toBe(401);

    // New password should succeed
    const newLogin = await request(app).post('/api/auth/login').send({
      username: TEST_OPERATOR.username,
      password: updatedPassword,
    });
    expect(newLogin.statusCode).toBe(200);
  });
});