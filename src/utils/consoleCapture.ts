
import { saveLog } from './logger';

const originalLog = console.log;
const originalWarn = console.warn;
const originalError = console.error;

console.log = (...args: unknown[]) => {
  originalLog(...args);
  void saveLog('INFO', args);
};

console.warn = (...args: unknown[]) => {
  originalWarn(...args);
  void saveLog('WARN', args);
};

console.error = (...args: unknown[]) => {
  originalError(...args);
  void saveLog('ERROR', args);
};
