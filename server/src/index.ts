import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import { app } from './app.js';
import { connectDB, disconnectDB } from './config/database.js';
import { initRealtimeServer } from './services/realtime.js';
import { ensureFounderFromEnv } from './modules/founder/founder.service.js';

const PORT = Number(process.env.PORT) || 5001;

function validateEnvironment() {
  if (process.env.NODE_ENV === 'production') {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.includes('replace_with') || jwtSecret.includes('dukaanos_kirana_super_secret')) {
      console.error('FATAL SECURITY ERROR: In production, JWT_SECRET must be explicitly set and be a cryptographically strong secret at least 32 characters long.');
      process.exit(1);
    }

    if (!process.env.MONGODB_URI) {
      console.error('FATAL CONFIG ERROR: MONGODB_URI environment variable is required in production.');
      process.exit(1);
    }
  }
}

async function bootstrap() {
  try {
    validateEnvironment();
    await connectDB();
    await ensureFounderFromEnv().catch((err) => {
      console.warn('⚠️  Could not auto-ensure founder from env:', err?.message || err);
    });
    
    const server = http.createServer(app);
    initRealtimeServer(server);

    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`\n❌ Error: Port ${PORT} is already in use by another process.`);
        console.error(`👉 To free port ${PORT}, run:\n   kill -9 $(lsof -ti :${PORT})\n`);
        process.exit(1);
      } else {
        console.error('Server error:', err);
        process.exit(1);
      }
    });

    server.listen(PORT, () => {
      console.log(`===============================================`);
      console.log(`🚀 DukaanOS Backend Server running on port ${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 Health Check: http://localhost:${PORT}/api/v1/health`);
      console.log(`===============================================`);
    });

    // Graceful Shutdown
    const shutdown = async (signal: string) => {
      console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);
      server.close(async () => {
        console.log('HTTP server closed.');
        try {
          await disconnectDB();
          console.log('MongoDB connection closed cleanly.');
          process.exit(0);
        } catch (err) {
          console.error('Error during MongoDB disconnect:', err);
          process.exit(1);
        }
      });

      // Force close if graceful shutdown takes longer than 10s
      setTimeout(() => {
        console.error('Graceful shutdown timeout exceeded. Terminating forcefully.');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap();


