import path from 'path';
import { backupDatabase } from './backup-database';
import { uploadToDrive } from './upload-gdrive';

const DB_NAME = 'test';
const TIMESTAMP = new Date().toISOString().replace(/:/g, '-');
const BACKUP_PATH = path.join(__dirname, 'backups');
const BACKUP_FILE = `${BACKUP_PATH}/${DB_NAME}_${TIMESTAMP}.gz`;

export const backupAndUpload = async (): Promise<void> => {
  try {
    const backupFile = await backupDatabase();
    console.log('FILE', backupFile)
    await uploadToDrive(backupFile, path.basename(backupFile));
  } catch (error) {
    console.error('Error en el proceso de respaldo y subida:', error);
  }
};
