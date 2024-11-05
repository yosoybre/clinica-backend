import { Router, Request, Response } from "express";
const router = Router();

router.get("/medical-speciality", async (req, res) => {
    const medicalSpecialties = [
      "Alergología",
      "Anestesiología",
      "Angiología",
      "Cardiología",
      "Cirugía General",
      "Cirugía Plástica",
      "Dermatología",
      "Endocrinología",
      "Gastroenterología",
      "Geriatría",
      "Ginecología",
      "Hematología",
      "Infectología",
      "Medicina Interna",
      "Medicina Nuclear",
      "Nefrología",
      "Neumología",
      "Neurología",
      "Nutriología",
      "Oftalmología",
      "Oncología",
      "Ortopedia",
      "Otorrinolaringología",
      "Pediatría",
      "Psiquiatría",
      "Radiología",
      "Rehabilitación",
      "Reumatología",
      "Traumatología",
      "Urología",
    ];
  
    res.status(200).json({ data: medicalSpecialties });
  });

export default router;
