import { model, Schema, Document, Types } from "mongoose";
import mongoose from "mongoose";

interface INurse extends Document {
  person_id: Types.ObjectId; 
  professional_license?: string; 
  deleted?: boolean; 
}

const NurseSchema = new Schema<INurse>(
  {
    person_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
      required: true,
      unique: true,
    },
    professional_license: {
      type: String,
      required: false,
      trim: true,
    },
    deleted: {
      type: Boolean,
      default: false, // Por defecto, no está eliminado
    },
  },
  {
    timestamps: true, // Agrega createdAt y updatedAt
    versionKey: false, // Desactiva __v
  }
);

const NurseModel = model<INurse>("Nurse", NurseSchema);

export { NurseModel, INurse };
