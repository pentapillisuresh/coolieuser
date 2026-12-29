
import { File, Paths } from 'expo-file-system';

const logFile = new File(Paths.document, 'app-logs.txt');

let writeQueue = Promise.resolve();

export const saveLog = (level: string, args: unknown[]) => {
  const timestamp = new Date().toISOString();

  const message = args
    .map((arg) => {
      if (arg instanceof Error) {
        return arg.stack || arg.message;
      }

      if (typeof arg === 'object' && arg !== null) {
        try {
          return JSON.stringify(arg);
        } catch {
          return '[Unserializable object]';
        }
      }

      return String(arg);
    })
    .join(' ');

  const line = `[${timestamp}] [${level}] ${message}\n`;

  // Serialize writes to prevent overlapping file operations.
  writeQueue = writeQueue.then(async () => {
    if (!logFile.exists) {
      logFile.create();
    }

    logFile.write(
      (logFile.exists ? logFile.textSync() : '') + line
    );
  }).catch((error) => {
    // Avoid calling console.error here to prevent recursion.
  });

  return writeQueue;
};
