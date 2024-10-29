import express, { Request, Response } from "express";
import { UserModel } from "../models/user";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";

const router = express.Router();

// Función para generar un código numérico de 6 dígitos
const generateCode = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString(); // Genera un número entre 100000 y 999999
};

router.get("/code", authMiddleware, authorizeRoles(['admin']), async (req: Request, res: Response) => {
  try {
    const code = generateCode(); // Genera un código sin verificar en la base de datos
    return res.status(200).json({ code });
  } catch (error) {
    console.error("Error generating code:", error);
    return res.status(500).json({ error: "Error generating code" });
  }
});


export default router;
