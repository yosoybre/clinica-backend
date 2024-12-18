import express, { Request, Response } from "express";
import { PersonModel } from "../models/person";
import { UserModel } from "../models/user";
import authorizeRoles from "../middlewares/authorize-roles";
import authMiddleware from "../middlewares/authorize-token";
import { PatientModel } from "../models/patient";
import { DoctorModel } from "../models/doctor";
import { NurseModel } from "../models/nurse";

const router = express.Router();

router.post(
  "/",
  authMiddleware,
  authorizeRoles(["admin", 'receptionist']),
  async (req: Request, res: Response) => {
    try {
      const {
        name,
        last_name,
        second_last_name,
        date_of_birth,
        roles,
        gender,
        phone,
        address,
      } = req.body; // Añadir gender

      // Validar que los datos mínimos requeridos estén presentes
      if (!name || !last_name || !date_of_birth || !gender) {
        // Validar también gender
        return res.status(400).json({ message: "Faltan datos requeridos" });
      }

      // Calcular el full_name
      const full_name = `${name} ${last_name} ${second_last_name || ""}`.trim();

      // Crear un nuevo documento en la colección "Person"
      const newPerson = new PersonModel({
        name,
        last_name,
        second_last_name,
        date_of_birth,
        roles,
        gender,
        full_name, 
        phone,
        address,
      });

      // Guardar en la base de datos
      const savedPerson = await newPerson.save();

      return res.status(201).json({
        message: "Persona registrada exitosamente",
        data: savedPerson,
      });
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Hubo un error al registrar la persona", error });
    }
  }
);

router.get("/", authMiddleware, authorizeRoles(["admin", 'receptionist', 'nurse']), async (req, res) => {
  try {
    const {
      page = "1",
      limit = "10",
      sortBy,
      order = "asc",
      filters = "{}",
    } = req.query;

    // Convertir a números
    const pageNumber = parseInt(page as string, 10);
    const limitNumber = parseInt(limit as string, 10);

    // Construir el objeto de consulta para el filtro
    // @ts-ignore
    const query = JSON.parse(filters);

    // Construir el objeto de ordenamiento
    const sort = {};
    if (sortBy) {
      // @ts-ignore
      sort[sortBy] = order === "desc" ? -1 : 1; // -1 para descendente, 1 para ascendente
    }

    // Obtener la lista de personas paginadas y ordenadas
    // @ts-ignore
    const people = await PersonModel.find(query)
      .sort(sort) // Aplicar el ordenamiento
      .skip((pageNumber - 1) * limitNumber) // Saltar los resultados de las páginas anteriores
      .limit(limitNumber); // Limitar la cantidad de resultados devueltos

    // Contar el total de personas para calcular el número total de páginas
    // @ts-ignore
    const total = await PersonModel.countDocuments(query);

    // Calcular el número total de páginas
    const totalPages = Math.ceil(total / limitNumber);

    return res.json({
      total_items: total,
      total_pages: totalPages,
      current_page: pageNumber,
      data: people,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Error al obtener la lista de personas", error });
  }
});

router.get(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", 'receptionist', 'nurse']),
  async (req, res) => {
    const personId = req.params.id; // Obtener el ID de los parámetros de la URL

    try {
      // Buscar la persona por ID
      const person = await PersonModel.findById(personId);

      // Verificar si la persona existe
      if (!person) {
        return res.status(404).json({ message: "Persona no encontrada" });
      }

      // Retornar la persona
      res.json(person);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener la persona", error });
    }
  }
);

router.get(
  "/:id/:relationRole",
  authMiddleware,
  authorizeRoles(["admin", 'receptionist', 'nurse']),
  async (req, res) => {
    const personId = req.params.id; // Obtener el ID de los parámetros de la URL
    const role = req.params.relationRole;

    try {
      let model;
      switch(role) {
        case 'user': 
        model = UserModel;
        break;
        case 'patient': 
        model = PatientModel;
        break;
        case 'doctor': 
        model = DoctorModel;
        break;
        case 'nurse': 
        model = NurseModel;
        break;
      }

      // Buscar la persona por ID
      const result = await (model as any)?.findOne({person_id: personId});

      // Verificar si la persona existe
      if (!result) {
        return res.status(404).json({ message: "Registro no encontrado" });
      }

      // Retornar la persona
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener la relación", error });
    }
  }
);

router.put(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin", 'receptionist']),
  async (req: Request, res: Response) => {
    const personId = req.params.id;

    const editableFields: string[] = [
      "name",
      "last_name",
      "second_last_name",
      "date_of_birth",
      "gender",
      'address',
      'phone'
    ];

    // Crear un objeto con los campos que vienen en el cuerpo de la solicitud y son editables
    const updateData: Partial<Record<string, string>> = {};
    editableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    try {
       // Verificar si alguno de los campos relacionados con el nombre está en la solicitud
       const { name, last_name, second_last_name } = updateData;

       // Si se incluyen campos relacionados al nombre, recalcular el full_name
       if (name || last_name || second_last_name) {
         const existingPerson = await PersonModel.findById(personId);
 
         if (!existingPerson) {
           return res.status(404).json({ message: "Persona no encontrada" });
         }
 
         const updatedName = name || existingPerson.name;
         const updatedLastName = last_name || existingPerson.last_name;
         const updatedSecondLastName = second_last_name || existingPerson.second_last_name;
 
         // Recalcular el full_name
         updateData.full_name = `${updatedName} ${updatedLastName} ${updatedSecondLastName || ""}`.trim();
       }


      const updatedPerson = await PersonModel.findByIdAndUpdate(
        personId,
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!updatedPerson) {
        return res.status(404).json({ message: "Persona no encontrada" });
      }

      // Incluir gender en la respuesta
      res.json({
        message: "Persona actualizada correctamente",
        data: updatedPerson,
      });
    } catch (error) {
      res
        .status(500)
        .json({ message: "Error al actualizar la persona", error });
    }
  }
);
// Ruta para eliminar persona
router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles(["admin"]),
  async (req: Request, res: Response) => {
    const personId = req.params.id;

    try {
      // Buscar la persona por su ID
      const person = await PersonModel.findById(personId);

      if (!person) {
        return res.status(404).json({ message: "Persona no encontrada" });
      }

      // Verificar si existe un usuario relacionado con el person_id de la persona
      const user = await UserModel.findOne({
        person_id: personId,
        status: "activated",
      });

      if (user) {
        return res.status(400).json({
          message:
            "No se puede eliminar la persona porque está relacionada con un usuario activo.",
        });
      }

      // Marcar la persona como eliminada (cambiar el campo `deleted` a `true`)
      person.deleted = true;
      await person.save();

      res.json({ message: "Persona marcada como eliminada correctamente" });
    } catch (error) {
      res
        .status(500)
        .json({
          message: "Ocurrió un error al intentar eliminar a la persona",
          error,
        });
    }
  }
);
export default router;
