import express, { Request, Response } from "express";
import { AdmissionModel } from "../models/admission";
import { PatientModel } from "../models/patient";
import { DoctorModel } from "../models/doctor";
import { RoomModel } from "../models/room";
import authMiddleware from "../middlewares/authorize-token";
import authorizeRoles from "../middlewares/authorize-roles";

const router = express.Router();

// POST /admission/:patientId - Registrar una nueva admisión
router.post(
  "/:patientId",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const { patientId } = req.params;
      const { doctor_id, room_id, admissioned_at, admissioned_time, reason, observations } = req.body;

      // Verificar que el paciente exista
      const patient = await PatientModel.findById(patientId);
      if (!patient) {
        return res.status(404).json({ message: "Paciente no encontrado." });
      }

      // Verificar que no tenga una admisión activa
      const activeAdmission = await AdmissionModel.findOne({ patient_id: patientId, status: "active" });
      if (activeAdmission) {
        return res.status(400).json({ message: "El paciente ya tiene una admisión activa." });
      }

      // Verificar que el doctor exista
      const doctor = await DoctorModel.findById(doctor_id);
      if (!doctor) {
        return res.status(404).json({ message: "Doctor no encontrado." });
      }

      // Verificar que la habitación exista y esté disponible
      const room = await RoomModel.findById(room_id);
      if (!room) {
        return res.status(404).json({ message: "Habitación no encontrada." });
      }

      const roomOccupied = await AdmissionModel.findOne({ room_id, status: "active" });
      if (roomOccupied) {
        return res.status(400).json({ message: "La habitación ya está ocupada por otra admisión activa." });
      }

      // Crear la nueva admisión
      const newAdmission = new AdmissionModel({
        patient_id: patientId,
        doctor_id,
        room_id,
        admissioned_at,
        admissioned_time,
        reason,
        observations,
        status: "active",
      });

      const savedAdmission = await newAdmission.save();

      res.status(201).json({
        message: "Admisión creada exitosamente",
        admission: savedAdmission,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error al crear la admisión" });
    }
  }
);

export default router;
