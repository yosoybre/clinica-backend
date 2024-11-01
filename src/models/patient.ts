import { model, Schema, Document } from "mongoose";
import mongoose from "mongoose";

interface IPatient extends Document {
  person_id: string; // ID de referencia a la colección Person
  date_of_birth: Date; // Fecha de nacimiento
  allergies?: string[]; // Alergias, opcional y de tipo array
  blood_type: string; // Tipo de sangre (por ejemplo: "A+", "O-", etc.)
}

const PatientSchema = new Schema(
  {
    person_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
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
      required: false, // Observaciones es opcional
      trim: true,
    },
  },
  {
    timestamps: true, // Agrega createdAt y updatedAt
    versionKey: false, // Desactiva __v
  }
);

const PatientModel = model<IPatient>("Patient", PatientSchema);

export { PatientModel, IPatient };
