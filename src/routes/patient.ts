import express, { Request, Response } from "express";
import { PatientModel } from "../models/patient";
import { PersonModel } from "../models/person"; // Importar el modelo de Person para verificar que exista
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";

const router = express.Router();

router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin", "receptionist"]),
  async (req: Request, res: Response) => {
    try {
      const { person_id, blood_type, allergies, observations, gender } =
        req.body;

      // Validar que el person_id existe en la colección Person
      const personExists = await PersonModel.findById(person_id);
      if (!personExists) {
        return res.status(404).json({ message: "El ID de persona no existe." });
      }

      const patientExists = await PatientModel.findOne({ person_id });
      if (patientExists) {
        return res
          .status(400)
          .json({ message: "Este paciente ya fue registrado." });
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
  }
);

router.get("/count", async (req: Request, res: Response) => {
  try {
    const patientCount = await PersonModel.countDocuments({
      roles: { $in: ["patient"] },
      $or: [
        { deleted: false },    // Incluye si `deleted` es `false`
        { deleted: { $exists: false } }, // O si no existe el campo `deleted`
      ],
    });

    res.status(200).json({ count: patientCount });
  } catch (error) {
    console.error("Error al contar pacientes:", error);
    res.status(500).json({ message: "Error interno del servidor" });
  }
});

// Obtener un doctor por ID
router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", "receptionist", "nurse"]),
  async (req: Request, res: Response) => {
    const { id } = req.params;

    try {
      const patient = await PatientModel.findById(id).populate("person_id");

      if (!patient) {
        return res.status(404).json({ message: "Paciente no encontrado" });
      }

      res.json(patient);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener el paciente", error });
    }
  }
);
router.put(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", "receptionist"]),
  async (req: Request, res: Response) => {
    const patientId = req.params.id;

    const editableFields: string[] = [
      "blood_type",
      "allergies",
      "observations",
      "gender",
    ];

    //Crear un objeto con los campos que vienen en el cuerpo de la solicitud y que son editrables.
    const updateData: Partial<Record<string, string>> = {};
    editableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    try {
      const updatePatient = await PatientModel.findByIdAndUpdate(
        patientId,
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!updatePatient) {
        return res.status(404).json({ message: "Paciente no encontrado" });
      }

      res.json({
        message: "Información del paciente actualizada de manera exitosa",
        data: updatePatient,
      });
    } catch (error) {
      res
        .status(500)
        .json({
          message: "Error al actualizar la información del paciente",
          error,
        });
    }
  }
);




export default router;
