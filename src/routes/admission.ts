import express, { Request, Response } from "express";
import { AdmissionModel } from "../models/admission";
import { PatientModel } from "../models/patient";
import { DoctorModel } from "../models/doctor";
import { RoomModel } from "../models/room";
import authMiddleware from "../middlewares/authorize-token";
import authorizeRoles from "../middlewares/authorize-roles";
import mongoose, { Types } from "mongoose";
import { PersonModel } from "../models/person";
import { isBefore, isAfter, parseISO, format } from 'date-fns';


const router = express.Router();

// POST /admission/:patientId - Registrar una nueva admisión
router.post(
  "/:personId",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const { personId } = req.params;
      const {
        doctor_id,
        room_id,
        admissioned_at,
        admissioned_time,
        reason,
        observations,
      } = req.body;

      // Verificar que el paciente exista y que el ID sea válido
      if (!Types.ObjectId.isValid(personId)) {
        return res.status(400).json({ message: "ID de paciente no válido." });
      }
      const patient = await PersonModel.findById(personId);
      if (!patient) {
        return res.status(404).json({ message: "Paciente no encontrado." });
      }

      // Verificar que el doctor exista y que el ID sea válido
      if (!Types.ObjectId.isValid(doctor_id)) {
        return res.status(400).json({ message: "ID de doctor no válido." });
      }
      const doctor = await PersonModel.findById(doctor_id);
      if (!doctor) {
        return res.status(404).json({ message: "Doctor no encontrado." });
      }

      // Verificar que la habitación exista, esté disponible y que el ID sea válido
      if (!Types.ObjectId.isValid(room_id)) {
        return res.status(400).json({ message: "ID de habitación no válido." });
      }
      const room = await RoomModel.findById(room_id);
      if (!room) {
        return res.status(404).json({ message: "Habitación no encontrada." });
      }

      const roomAvailable = await RoomModel.findOne({
        _id: room_id,
        status: "available",
      });
      if (!roomAvailable) {
        return res.status(400).json({
          message: "La habitación ya está ocupada por otro paciente.",
        });
      }
      // Crear la nueva admisión
      const newAdmission = new AdmissionModel({
        patient_id: personId,
        doctor_id,
        room_id,
        admissioned_at,
        admissioned_time,
        reason,
        observations,
        status: "active",
      });

      const savedAdmission = await newAdmission.save();
      await RoomModel.findByIdAndUpdate(room_id, { status: "occupied" });

      res.status(201).json({
        message: "Admisión creada exitosamente",
        data: savedAdmission,
      });
    } catch (error) {
      res.status(500).json({ message: "Error al crear la admisión" });
    }
  }
);
// DELTE /patient/discharge/:admissionId - Marcar la admisión como eliminada
router.put(
  "/discharge/:admissionId",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { admissionId } = req.params;
    let { finished_at, finished_time } = req.body;  // Cambiar const por let

    try {
      // Verificar si la admisión existe y está activa
      const admission = await AdmissionModel.findById(admissionId);
      if (!admission) {
        return res.status(404).json({ message: "Admisión no encontrada." });
      }

      if (admission.status === "finished") {
        return res.status(400).json({ message: "La admisión ya fue finalizada, no es posible dar de alta nuevamente." });
      }

      if (admission.status !== "active") {
        return res.status(400).json({ message: "La admisión no está activa, no es posible dar de alta." });
      }

      // Verificar que admissioned_at esté definido y convertirlo a una fecha
      if (!admission.admissioned_at) {
        return res.status(400).json({ message: "La fecha de admisión no está definida." });
      }
      const admissionDate = new Date(admission.admissioned_at);

      // Validación y asignación de fecha de alta
      let dischargeDate = new Date(); // Fecha actual por defecto
      if (finished_at) {
        const parsedFinishedAt = parseISO(finished_at); // Parsear a objeto Date

        if (isBefore(parsedFinishedAt, admissionDate)) {
          return res.status(400).json({ message: "La fecha de alta debe ser posterior a la fecha de admisión." });
        }
        dischargeDate = parsedFinishedAt;
      } else {
        finished_at = format(new Date(), 'yyyy-MM-dd'); // Guardar la fecha actual si no se proporciona
      }

      // Validación y asignación de hora de alta
      let dischargeTime = new Date().toTimeString().slice(0, 5); // Hora actual por defecto en formato "HH:mm"
      if (finished_time) {
        const currentTime = new Date().toTimeString().slice(0, 5);

        /*if (finished_time > currentTime) {
          return res.status(400).json({ message: "La hora de alta debe ser menor a la hora actual." });
        }*/
        dischargeTime = finished_time;
      } else {
        finished_time = format(new Date(), 'HH:mm'); // Guardar la hora actual si no se proporciona
      }

      // Actualizar el estado de la admisión y guardar fecha y hora de alta
      admission.status = "finished";
      admission.finished_at = dischargeDate;
      admission.finished_time = dischargeTime;
      await admission.save();

      // Actualizar el estado de la habitación a "available"
      await RoomModel.findByIdAndUpdate(admission.room_id, { status: 'available' });

      res.status(200).json({ message: "Paciente dado de alta.", data: admission });
    } catch (error) {
      res.status(500).json({ message: "Error al dar de alta al paciente." });
    }
  }
);

router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const {
        page = "1",
        limit = "10",
        sortBy,
        order = "asc",
        search = "",
        filters = "{}",
      } = req.query;

      // Convertir a números
      const pageNumber = parseInt(page as string, 10);
      const limitNumber = parseInt(limit as string, 10);

      // Construir el objeto de consulta
      const query: any = {
        status: { $ne: "deleted" },
        ...JSON.parse(filters as string),
      };

      // Construir el objeto de ordenamiento
      const sort: any = {};
      if (sortBy) {
        sort[`${sortBy}`] = order === "desc" ? -1 : 1;
      }

      // Consulta de IDs de admisiones paginada
      const admissions = await AdmissionModel.find(query)
        .populate({
          path: "patient_id",
          select: "full_name",
          match: search ? { full_name: new RegExp(search as string, "i") } : {}, // Aplicar filtro solo si search existe
        })
        .populate({
          path: "doctor_id",
          select: "full_name",
          match: search ? { full_name: new RegExp(search as string, "i") } : {},
        })
        .populate({
          path: "room_id",
          select: "number",
          match: search ? { number: new RegExp(search as string, "i") } : {},
        })
        .sort(sort)
        .skip((pageNumber - 1) * limitNumber)
        .limit(limitNumber)
        .exec();

      // Filtrar admisiones donde no haya coincidencia en el populate
      const filteredAdmissionsIds = admissions
        .filter(
          (admission) =>
            admission.patient_id || admission.doctor_id || admission.room_id
        )
        .map((admission) => admission._id);

      const paginatedAdmissions = await AdmissionModel.find({
        _id: { $in: filteredAdmissionsIds },
      })
        .populate({
          path: "patient_id",
          select: "full_name",
        })
        .populate({
          path: "doctor_id",
          select: "full_name",
        })
        .populate({
          path: "room_id",
          select: "number",
        })
        .sort(sort)
        .skip((pageNumber - 1) * limitNumber)
        .limit(limitNumber)
        .exec();

      const totalAdmissions = await AdmissionModel.countDocuments({
        user_id: { $in: filteredAdmissionsIds },
      });
      const totalPages = Math.ceil(totalAdmissions / limitNumber);

      return res.json({
        total_items: totalAdmissions,
        total_pages: totalPages,
        current_page: pageNumber,
        data: paginatedAdmissions,
      });
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Error al obtener admisiones", error });
    }
  }
);

router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { id } = req.params;

    try {
      const admission = await AdmissionModel.findById(id);

      if (!admission) {
        return res.status(404).json({ message: "Doctor no encontrado" });
      }

      const patient = await PersonModel.findById(admission.patient_id);
      const doctor = await PersonModel.findById(admission.doctor_id);
      const room = await RoomModel.findById(admission.room_id);

      res.json({
        ...admission.toJSON(),
        patient,
        doctor,
        room,
      });
    } catch (error) {
      res.status(500).json({ message: "Error al obtener el doctor", error });
    }
  }
);


export default router;
