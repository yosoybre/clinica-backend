// src/routes/nurse.routes.ts
import { Router, Request, Response } from "express";
import { UserModel } from "../models/user";
import { NurseModel } from "../models/nurse";
import { PersonModel } from "../models/person"; 
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";

const router = Router();

// Crear una nueva enfermera
router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { person_id, professional_license, gender } = req.body;

    try {
      // Validar que `person_id` exista en la colección `Person`
      const personExists = await PersonModel.findById(person_id);
      if (!personExists) {
        return res.status(404).json({ message: "La persona no existe" });
      }

       // Verificar si la enfermera ya existe (misma persona y no eliminada)
       const nurseExists = await NurseModel.findOne({ person_id, deleted: false });
       if (nurseExists) {
         return res.status(400).json({ message: "Esta enfermera ya fue registrada" });
       }

      // Crear la enfermera
      const nurse = new NurseModel({
        person_id,
        professional_license,
        gender
      });

      await nurse.save();
      res.status(201).json({ message: "Enfermera creada exitosamente", nurse });
    } catch (error) {
      res.status(500).json({ message: "Error al crear la Enfermera", error });
    }
  }
);

// Obtener todas las enfermeras
router.get(
  "/",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const nurses = await NurseModel.find({ deleted: false }).populate("person_id");
      res.status(200).json(nurses);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener nurses", error });
    }
  }
);

// Obtener una enfermera por ID
router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    try {
      const nurse = await NurseModel.findById(req.params.id).populate("person_id");
      if (!nurse || nurse.deleted) {
        return res.status(404).json({ message: "Nurse no encontrada" });
      }
      res.status(200).json(nurse);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener la nurse", error });
    }
  }
);

// Actualizar una enfermera por ID
router.put(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const { person_id, professional_license, gender } = req.body;

    try {
        const nurse = await NurseModel.findById(id);
        if (!nurse) {
          return res.status(404).json({ message: "Enfermera no encontrada" });
        }

     // Validar que `person_id` exista si se proporciona uno nuevo
     if (person_id && person_id !== nurse.person_id.toString()) {
        const personExists = await PersonModel.findById(person_id);
        if (!personExists) {
          return res.status(404).json({ message: "La persona especificada no existe" });
        }
        nurse.person_id = person_id;
      }

     // Actualizar los campos
     nurse.professional_license = professional_license || nurse.professional_license;

     // Actualizar gender solo si se proporciona en la solicitud
     if (gender) {
       await PersonModel.findByIdAndUpdate(nurse.person_id, { gender }, { new: true });
     }

     // Guardar el doctor
     await nurse.save();

     // Obtener la información de la persona asociada
     const updatedPerson = await PersonModel.findById(nurse.person_id);

     res.json({
       message: "Enfermera actualizada exitosamente",
       nurse: {
         ...nurse.toObject(), // Convertir el documento a un objeto literal
         gender: updatedPerson?.gender // Incluir gender de la persona
       }
     });
   } catch (error) {
     res.status(500).json({ message: "Error al actualizar datos de enfermera", error });
   }
 }
);

// Eliminar (soft delete) una enfermera por ID
router.delete(
    "/:id",
    authMiddleware,
    authorizeRoles(["admin"]),
    async (req: Request, res: Response) => {
      const { id } = req.params;
  
      try {
        // Verificar que la enfermera exista
        const nurse = await NurseModel.findById(id);
        if (!nurse) {
          return res.status(404).json({ message: "Enfermera no encontrada" });
        }
  
        // Validar si la persona asociada a la enfermera está relacionada a un usuario activo
        const activeUser = await UserModel.findOne({
          person_id: nurse.person_id,
          status: "activated",
        });
  
        if (activeUser) {
          return res.status(400).json({
            message: "No se puede eliminar a la enfermera porque está asociado a un usuario activo.",
          });
        }
  
        // Si no está relacionado a un usuario activo, marcar como eliminado
        nurse.deleted = true;
        await nurse.save();
  
        res.json({ message: "Estado de eliminado actualizado correctamente para la enfermera" });
      } catch (error) {
        res.status(500).json({ message: "Error al actualizar el estado de eliminado", error });
      }
    }
  );


export default router;
