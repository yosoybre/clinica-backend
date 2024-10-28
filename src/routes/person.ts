import express, { Request, Response } from "express";
import { PersonModel } from "../models/person";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";

const router = express.Router();

router.post("/", authMiddleware, authorizeRoles(['admin']), async (req: Request, res: Response) => {
  try {
    const { name, last_name, second_last_name, date_of_birth, roles } = req.body;

    // Validar que los datos mínimos requeridos estén presentes
    if (!name || !last_name || !date_of_birth) {
      return res.status(400).json({ message: "Faltan datos requeridos" });
    }

    // Crear un nuevo documento en la colección "Person"
    const newPerson = new PersonModel({
      name,
      last_name,
      second_last_name,
      date_of_birth,
      roles,
    });

    // Guardar en la base de datos
    const savedPerson = await newPerson.save();

    // Enviar respuesta exitosa
    return res.status(201).json({ message: "Persona registrada exitosamente", person: savedPerson });
  } catch (error) {
    console.error("Error al registrar la persona:", error);
    return res.status(500).json({ message: "Hubo un error al registrar la persona", error });
  }
});

export default router;


