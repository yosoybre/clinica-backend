import { Router, Request, Response } from "express";
import { UserModel } from "../models/user";
import { DoctorModel } from "../models/doctor";
import { PersonModel } from "../models/person";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";
const router = Router();

// Crear un nuevo doctor
router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { person_id, specialities, professional_license } = req.body;

    try {
      // Validar que `person_id` exista en la colección `Person`
      const personExists = await PersonModel.findById(person_id);
      if (!personExists) {
        return res.status(404).json({ message: "La persona no existe" });
      }

      // Crear el doctor
      const doctor = new DoctorModel({
        person_id,
        specialities,
        professional_license,
      });

      await doctor.save();
      res.status(201).json({ message: "Doctor creado exitosamente", doctor });
    } catch (error) {
      res.status(500).json({ message: "Error al crear el doctor", error });
    }
  }
);

// Obtener la lista de doctores
router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (_req: Request, res: Response) => {
    try {
      const doctors = await DoctorModel.find().populate("person_id", "name last_name");
      res.json(doctors);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener la lista de doctores", error });
    }
  }
);

// Obtener un doctor por ID
router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { id } = req.params;

    try {
      const doctor = await DoctorModel.findById(id).populate("person_id", "name last_name");

      if (!doctor) {
        return res.status(404).json({ message: "Doctor no encontrado" });
      }

      res.json(doctor);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener el doctor", error });
    }
  }
);

// Actualizar un doctor
router.put(
    "/:id",
    authMiddleware,
    authorizeRoles(["admin"]),
    async (req: Request, res: Response) => {
      const { id } = req.params;
      const { person_id, specialities, professional_license, gender } = req.body;
  
      try {
        // Validar que el doctor exista
        const doctor = await DoctorModel.findById(id);
        if (!doctor) {
          return res.status(404).json({ message: "Doctor no encontrado" });
        }
  
        // Validar que `person_id` exista si se proporciona uno nuevo
        if (person_id && person_id !== doctor.person_id.toString()) {
          const personExists = await PersonModel.findById(person_id);
          if (!personExists) {
            return res.status(404).json({ message: "La persona especificada no existe" });
          }
          doctor.person_id = person_id;
        }
  
        // Actualizar los campos
        doctor.specialities = specialities || doctor.specialities;
        doctor.professional_license = professional_license || doctor.professional_license;
  
        // Actualizar gender solo si se proporciona en la solicitud
        if (gender) {
          await PersonModel.findByIdAndUpdate(doctor.person_id, { gender }, { new: true });
        }
  
        // Guardar el doctor
        await doctor.save();
  
        // Obtener la información de la persona asociada
        const updatedPerson = await PersonModel.findById(doctor.person_id);
  
        res.json({
          message: "Doctor actualizado exitosamente",
          doctor: {
            ...doctor.toObject(), // Convertir el documento a un objeto literal
            gender: updatedPerson?.gender // Incluir gender de la persona
          }
        });
      } catch (error) {
        res.status(500).json({ message: "Error al actualizar el doctor", error });
      }
    }
  );
// Eliminar un doctor

router.delete(
    "/:id",
    authMiddleware,
    authorizeRoles(["admin"]),
    async (req: Request, res: Response) => {
      const { id } = req.params;
  
      try {
        // Verificar que el doctor exista
        const doctor = await DoctorModel.findById(id);
        if (!doctor) {
          return res.status(404).json({ message: "Doctor no encontrado" });
        }
  
        // Validar si la persona asociada al doctor está relacionada a un usuario activo
        const activeUser = await UserModel.findOne({
          person_id: doctor.person_id,
          status: "activated",
        });
  
        if (activeUser) {
          return res.status(400).json({
            message: "No se puede eliminar el doctor porque está asociado a un usuario activo.",
          });
        }
  
        // Si no está relacionado a un usuario activo, marcar como eliminado
        doctor.deleted = true;
        await doctor.save();
  
        res.json({ message: "Estado de eliminado actualizado correctamente para el doctor" });
      } catch (error) {
        res.status(500).json({ message: "Error al actualizar el estado de eliminado", error });
      }
    }
  );

  /**Obtener especialidades médicas */
 

export default router;
