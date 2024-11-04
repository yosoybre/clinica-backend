import express, { Request, Response } from "express";
import { PatientModel } from "../models/patient";
import { PersonModel } from "../models/person"; // Importar el modelo de Person para verificar que exista
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";


const router = express.Router();

router.post("/", authMiddleware, authorizeRoles(["admin"]), async (req: Request, res: Response) => {
    try {
      const { person_id, blood_type, allergies, observations, gender } = req.body;
  
      // Validar que el person_id existe en la colección Person
      const personExists = await PersonModel.findById(person_id);
      if (!personExists) {
        return res.status(404).json({ message: "El ID de persona no existe." });
      }
  
      const patientExists = await PatientModel.findOne({ person_id });
      if (patientExists) {
        return res.status(400).json({ message: "Este paciente ya fue registrado." });
      }
  
      const newPatient = new PatientModel({
        person_id,
        blood_type,
        allergies,
        observations,
        gender,
      });
  
      const savedPatient = await newPatient.save();
  
      res.status(201).json({
        message: "Paciente creado exitosamente",
        patient: savedPatient,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error al crear el paciente" });
    }
  });

export default router;
