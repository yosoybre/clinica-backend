import { exec } from 'child_process';
import path from 'path';

const DB_NAME = 'test';
const BACKUP_PATH = path.join(__dirname, 'backups');
const TIMESTAMP = new Date().toISOString().replace(/:/g, '-');
const BACKUP_FILE = `${BACKUP_PATH}/${DB_NAME}_${TIMESTAMP}.gz`;

export const backupDatabase = (): Promise<string> => {
  return new Promise((resolve, reject) => {
    exec(`mongodump --db=${DB_NAME} --archive=${BACKUP_FILE} --gzip`, (error, stdout, stderr) => {
      if (error) {
        console.error(`Error al hacer el respaldo: ${error.message}`);
        reject(error);
      } else {
        console.log(`Respaldo completado: ${BACKUP_FILE}`);
        resolve(BACKUP_FILE);
      }
    });
  });
};
