import express, { Request, Response } from "express";
import { AdmissionModel } from "../models/admission";
import { PatientModel } from "../models/patient";
import { DoctorModel } from "../models/doctor";
import { RoomModel } from "../models/room";
import authMiddleware from "../middlewares/authorize-token";
import authorizeRoles from "../middlewares/authorize-roles";
import mongoose, { Types } from "mongoose";
import { PersonModel } from "../models/person";
import { isBefore, isAfter, parseISO, format } from "date-fns";
import { OrderModel } from "../models/order";

const router = express.Router();

// POST /admission/:patientId - Registrar una nueva admisión
router.post(
  "/:personId",
  authMiddleware,
  authorizeRoles(["admin", "receptionist"]),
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
  authorizeRoles(["admin", "receptionist"]),
  async (req: Request, res: Response) => {
    const { admissionId } = req.params;
    let { finished_at, finished_time } = req.body; // Cambiar const por let

    try {
      // Verificar si la admisión existe y está activa
      const admission = await AdmissionModel.findById(admissionId);
      if (!admission) {
        return res.status(404).json({ message: "Admisión no encontrada." });
      }

      if (admission.status === "finished") {
        return res.status(400).json({
          message:
            "La admisión ya fue finalizada, no es posible dar de alta nuevamente.",
        });
      }

      if (admission.status !== "active") {
        return res.status(400).json({
          message: "La admisión no está activa, no es posible dar de alta.",
        });
      }

      // Verificar que admissioned_at esté definido y convertirlo a una fecha
      if (!admission.admissioned_at) {
        return res
          .status(400)
          .json({ message: "La fecha de admisión no está definida." });
      }
      const admissionDate = new Date(admission.admissioned_at);

      // Validación y asignación de fecha de alta
      let dischargeDate = new Date(); // Fecha actual por defecto
      if (finished_at) {
        const parsedFinishedAt = parseISO(finished_at); // Parsear a objeto Date

        if (isBefore(parsedFinishedAt, admissionDate)) {
          return res.status(400).json({
            message:
              "La fecha de alta debe ser posterior a la fecha de admisión.",
          });
        }
        dischargeDate = parsedFinishedAt;
      } else {
        finished_at = format(new Date(), "yyyy-MM-dd"); // Guardar la fecha actual si no se proporciona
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
        finished_time = format(new Date(), "HH:mm"); // Guardar la hora actual si no se proporciona
      }

      // Actualizar el estado de la admisión y guardar fecha y hora de alta
      admission.status = "finished";
      admission.finished_at = dischargeDate;
      admission.finished_time = dischargeTime;
      await admission.save();

      // Actualizar el estado de la habitación a "available"
      await RoomModel.findByIdAndUpdate(admission.room_id, {
        status: "available",
      });

      res
        .status(200)
        .json({ message: "Paciente dado de alta.", data: admission });
    } catch (error) {
      res.status(500).json({ message: "Error al dar de alta al paciente." });
    }
  }
);

router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin", "nurse", "receptionist"]),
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

export const getAdmissionsAndDischarges = async (
  req: Request,
  res: Response
) => {
  try {
    // Obtener la fecha de hoy
    const today = new Date();

    // Restar 4 meses a la fecha actual
    const fourMonthsAgo = new Date(today);
    fourMonthsAgo.setMonth(today.getMonth() - 4); // Restamos 4 meses

    // Establece las fechas de inicio y fin para los últimos 4 meses
    const startOfPeriod = new Date(fourMonthsAgo.setDate(1)); // Primer día de hace 4 meses
    const endOfPeriod = new Date(today); // Fecha actual

    // Obtener admisiones de los últimos 4 meses
    const admissions = await AdmissionModel.aggregate([
      {
        $match: {
          admissioned_at: { $gte: startOfPeriod, $lte: endOfPeriod }, // Filtramos por fecha
          status: "active", // Filtramos solo admisiones activas
        },
      },
      {
        $group: {
          _id: { $month: "$admissioned_at" }, // Agrupamos por mes
          count: { $sum: 1 }, // Contamos las admisiones por mes
        },
      },
      {
        $sort: { _id: 1 }, // Ordenamos por mes de forma ascendente
      },
    ]);

    // Obtener altas de los últimos 4 meses
    const discharges = await AdmissionModel.aggregate([
      {
        $match: {
          finished_at: { $gte: startOfPeriod, $lte: endOfPeriod }, // Filtramos por fecha de alta
          status: "finished", // Filtramos solo las altas
        },
      },
      {
        $group: {
          _id: { $month: "$finished_at" }, // Agrupamos por mes de alta
          count: { $sum: 1 }, // Contamos las altas por mes
        },
      },
      {
        $sort: { _id: 1 }, // Ordenamos por mes de forma ascendente
      },
    ]);

    // Crear un array con los números de los últimos 4 meses
    const months = [
      today.getMonth() + 1,
      today.getMonth(),
      today.getMonth() - 1,
      today.getMonth() - 2,
    ].map((month) => (month <= 0 ? month + 12 : month));

    // Crear arrays de 4 meses para las admisiones y altas, asegurando que cada mes tenga un valor, incluso si es 0
    const admissionCounts = months.map((month) => {
      const admission = admissions.find((item) => item._id === month);
      return admission ? admission.count : 0;
    });

    const dischargeCounts = months.map((month) => {
      const discharge = discharges.find((item) => item._id === month);
      return discharge ? discharge.count : 0;
    });

    admissionCounts.reverse();
    dischargeCounts.reverse();

    // Responder con los datos en el formato adecuado para el frontend
    res.json({
      datasets: [
        { data: admissionCounts, label: "Admisiones" },
        { data: dischargeCounts, label: "Altas" },
      ],
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error al obtener los datos de admisiones y altas" });
  }
};
router.get(
  "/count-last-months",
  authMiddleware,
  authorizeRoles(["admin"]),
  getAdmissionsAndDischarges
);

router.get(
  "/count-by-date",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req, res) => {
    try {
      // Obtener la fecha desde los parámetros de la consulta
      const { date } = req.query;

      if (!date) {
        return res.status(400).json({
          success: false,
          message: "El parámetro 'date' es obligatorio en formato YYYY-MM-DD",
        });
      }

      // Convertir la fecha a rangos de inicio y fin del día
      const dayStart = new Date(`${date}T00:00:00.000Z`);
      const dayEnd = new Date(`${date}T23:59:59.999Z`);

      // Realizar el conteo de admisiones en el rango
      const admissionCount = await AdmissionModel.countDocuments({
        admissioned_at: { $gte: date }, // Rango del día especificado
        status: { $ne: "deleted" }, // Excluir admisiones eliminadas
      });

      res.status(200).json({
        success: true,
        data: { count: admissionCount },
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: "Error counting admissions by date",
        error: error.message,
      });
    }
  }
);

router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", "nurse", "receptionist", "cashier"]),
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

router.get(
  "/:admissionId/analysis",
  authMiddleware,
  authorizeRoles(["admin", "nurse"]),
  async (req: Request, res: Response) => {
    const { admissionId } = req.params;

    try {
      // Realizamos un aggregate para obtener los análisis de las órdenes
      const analyses = await OrderModel.aggregate([
        {
          $match: {
            admission_id: new mongoose.Types.ObjectId(admissionId),
          },
        },
        {
          $unwind: "$analysis", // Separar cada elemento del array `analysis`
        },
        {
          $lookup: {
            from: "labanalyses", // Nombre de la colección de análisis de laboratorio
            localField: "analysis.analysis_id",
            foreignField: "_id",
            as: "analysisDetails",
          },
        },
        {
          $unwind: "$analysisDetails", // Desempaquetar el array resultante del lookup
        },
        {
          $project: {
            _id: 0, // Excluir el _id de la orden
            analysis_id: "$analysis.analysis_id",
            price: "$analysis.price",
            name: "$analysisDetails.name",
            description: "$analysisDetails.description",
          },
        },
      ]);

      if (!analyses.length) {
        return res.status(404).json({
          message:
            "No se encontraron análisis para el admission_id proporcionado.",
        });
      }

      // @ts-ignore
      const userRoles = req.person?.roles || [];
      const isAdmin = userRoles.includes("admin");

      const sanitizedData = isAdmin
        ? analyses // Si es admin, se devuelven todos los datos
        : analyses.map((analysis) => {
            const { price, ...rest } = analysis; // Excluye el campo `price`
            return rest;
          });

      return res.status(200).json({
        message: "Análisis obtenidos exitosamente.",
        data: sanitizedData,
      });
    } catch (error) {
      console.error("Error al obtener los análisis:", error);
      return res.status(500).json({
        message: "Error interno al obtener los análisis.",
        error,
      });
    }
  }
);

// Endpoint para contar órdenes por admission_id y status
router.get('/:admissionId/count-orders-by-status', authMiddleware,
  authorizeRoles(["admin"]), async (req: Request, res: Response) => {
  try {
    const { admissionId } = req.params;

    const { status } = req.query;

    // Validar que se haya pasado admission_id y status
    if (!admissionId || !status || !Array.isArray(status)) {
      return res.status(400).json({ message: 'Debe proporcionar un admission_id y un array de status' });
    }

    // Convertir el status en un array si se pasa como string
    const statusArray = Array.isArray(status) ? status : [status];

    // Hacer la consulta a la base de datos
    const count = await OrderModel.countDocuments({
      admission_id: admissionId, 
      status: { $in: statusArray }
    });

    // Devolver la cantidad de órdenes que coinciden con los parámetros
    return res.status(200).json({ count });
  } catch (error) {
    console.error('Error al contar órdenes:', error);
    return res.status(500).json({ message: 'Hubo un error al procesar la solicitud' });
  }
});

export default router;
