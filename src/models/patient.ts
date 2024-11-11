import { model, Schema, Document, Types } from "mongoose";
import mongoose from "mongoose";

interface IPatient extends Document {
  person_id: Types.ObjectId;     // Referencia a la colección Person
  date_of_birth: Date;           // Fecha de nacimiento
  allergies?: string[];           // Alergias, opcional
  blood_type: string;             // Tipo de sangre
  observations?: string;          // Observaciones, opcional
  created_by?: Types.ObjectId;    // ID del usuario que crea el registro
  updated_by?: Types.ObjectId;    // ID del usuario que actualiza el registro
}

const PatientSchema = new Schema(
  {
    person_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
      required: true,
    },
    date_of_birth: {              // Asegurarse de que date_of_birth esté presente en el esquema
      type: Date,
      required: true,
    },
    blood_type: {
      type: String,
      required: true,
      match: [/^(A|B|AB|O)[+-]$/, "Tipo de sangre no válido."],
    },
    allergies: {
      type: [String],
      required: false,
    },
    observations: {
      type: String,
      required: false,
      trim: true,
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: 'Person',
      required: false,
    },
    updated_by: {
      type: Schema.Types.ObjectId,
      ref: 'Person',
      required: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Conversión a `unknown` antes de convertir a `IPatient`
const PatientModel = model<IPatient>("Patient", PatientSchema) as unknown as typeof model;

export { PatientModel, IPatient };
