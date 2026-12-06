import mongoose from 'mongoose';
let connectionPromise;

export async function connectDB() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI missing in .env');
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET missing in .env');
  mongoose.set('strictQuery', true);
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connectionPromise) {
    const pending = mongoose.connect(process.env.MONGO_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    })
      .then(async () => {
        await mongoose.syncIndexes();
        console.log('MongoDB connected');
        return mongoose.connection;
      })
      .finally(() => {
        if (connectionPromise === pending) connectionPromise = undefined;
      });
    connectionPromise = pending;
  }
  return connectionPromise;
}
