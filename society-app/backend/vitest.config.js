import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/society_os_test',
      JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-123456',
      APP_URL: 'http://localhost:3000',
    },
    fileParallelism: false,
  },
});
