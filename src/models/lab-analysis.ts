import { Schema, model, Document } from "mongoose";

interface ILabAnalysis extends Document {
  name: string;
  price: number;
  deleted?: boolean; // Campo para eliminación lógica
}

const LabAnalysisSchema = new Schema<ILabAnalysis>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: [0, "El precio debe ser mayor o igual a 0."],
    },
    deleted: {
      type: Boolean,
      default: false, // No eliminado por defecto
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const LabAnalysisModel = model<ILabAnalysis>("LabAnalysis", LabAnalysisSchema);
