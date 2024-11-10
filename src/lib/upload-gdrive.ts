import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';

const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');
const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const auth = new google.auth.GoogleAuth({
  keyFile: CREDENTIALS_PATH,
  scopes: SCOPES,
});
const drive = google.drive({ version: 'v3', auth });

export const uploadToDrive = async (filePath: string, fileName: string): Promise<void> => {
  try {
    const fileMetadata = { name: fileName };
    const media = {
      mimeType: 'application/gzip',
      body: fs.createReadStream(filePath),
    };

    const response = await drive.files.create({
      requestBody: fileMetadata,
      media: media,
      fields: 'id',
    });

    console.log(`Archivo subido exitosamente: ${response.data.id}`);
  } catch (error) {
    console.error('Error al subir a Google Drive:', error);
  }
};
