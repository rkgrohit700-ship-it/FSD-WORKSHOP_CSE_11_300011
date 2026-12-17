import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects to MongoDB using MONGO_URI, with automatic fallback to
 * mongodb-memory-server when USE_IN_MEMORY_DB=true or local MongoDB is unreachable.
 */
export async function connectDB() {
  const useMemoryOnly = process.env.USE_IN_MEMORY_DB === 'true';
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/emp_management_system';

  if (!useMemoryOnly) {
    try {
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 2500,
      });
      console.log(`MongoDB connected: ${conn.connection.host}`);
      return { mode: 'external', uri: mongoUri };
    } catch (err) {
      if (process.env.NODE_ENV === 'production') {
        throw err;
      }
      console.warn(`External MongoDB unavailable (${err.message}). Starting embedded MongoMemoryServer...`);
    }
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  const memUri = memoryServer.getUri();
  const conn = await mongoose.connect(memUri);
  console.log(`Embedded MongoDB connected: ${conn.connection.host}`);
  return { mode: 'memory', uri: memUri };
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
