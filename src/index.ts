import "./lib/db";
import express from "express";
import countryRoutes from "./routes/country";
import * as dotenv from 'dotenv';
import cors from 'cors';

// Cargar las variables de entorno
dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.raw({ type: "application/vnd.custom-type" }));
app.use(express.text({ type: "text/html" }));

// Configurar CORS para permitir solicitudes desde cualquier origen
app.use(cors()); // TODO: limitar acceso

app.get("/", async (req, res) => {
  res.json({ message: "Please visit /countries to view all the countries" });
});

app.use("/countries", countryRoutes);

app.listen(port, () => {
  console.log(`Example app listening at http://localhost:${port}`);
});
