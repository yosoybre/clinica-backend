import "./lib/db";
import express from "express";
import authRoutes from "./routes/auth";
import personRoutes from "./routes/person";
import userRoutes from "./routes/users";
import roomRoutes from "./routes/room";
import patientRoutes from "./routes/patient";
import doctorRoutes from "./routes/doctor";
import catalogsRoutes from "./routes/catalogs";
import admissionRoutes from "./routes/admission";
import * as dotenv from 'dotenv';
import cors from 'cors';
import cron from 'node-cron';
import { backupAndUpload } from "./lib/backup-and-upload";

cron.schedule('0 */12 * * *', () => {
  console.log('Iniciando respaldo de base de datos...');
  backupAndUpload();
});
//backupAndUpload();


// Cargar las variables de entorno
dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.raw({ type: "application/vnd.custom-type" }));
app.use(express.text({ type: "text/html" }));
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Configurar CORS para permitir solicitudes desde cualquier origen
app.use(cors()); // TODO: limitar acceso de direcciones

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/person", personRoutes);
app.use("/api/v1/user", userRoutes);
app.use("/api/v1/room", roomRoutes);
app.use("/api/v1/patient", patientRoutes);
app.use("/api/v1/doctor", doctorRoutes);
app.use("/api/v1/catalog", catalogsRoutes);
app.use("/api/v1/admission", admissionRoutes);
app.use("/api/v1/patient", admissionRoutes);

app.listen(port, () => {
  console.log(`Example app listening at http://localhost:${port}`);
});

