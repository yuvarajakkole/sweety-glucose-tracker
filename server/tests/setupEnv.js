process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
// Low cost factor keeps the auth tests quick; production uses 10.
process.env.BCRYPT_ROUNDS = '4';
