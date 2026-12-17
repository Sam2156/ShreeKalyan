import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

await connectDB();
createApp().listen(env.PORT, () => console.log(`Server running on port ${env.PORT}`));
