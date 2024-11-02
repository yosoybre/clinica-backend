import { model, Schema, Document } from "mongoose";
import mongoose from "mongoose";

interface IDoctor extends Document {
  person_id: string; 
  specialities: string[]; 
  professional_license?: string; 
  deleted?: boolean;
}

const DoctorSchema = new Schema(
  {
    person_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
      required: true,
      validate: {
        validator: async function (value: string) {
          const personExists = await mongoose.model("Person").exists({ _id: value });
          return personExists !== null;
        },
        message: "La persona referenciada no existe.",
      },
    },
    specialities: {
      type: [String],
      required: true,
      validate: {
        validator: function (value: string[]) {
          return value.length > 0; 
        },
        message: "Debe haber al menos una especialidad.",
      },
    },
    professional_license: {
        type: String,
        required: false,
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

const DoctorModel = model<IDoctor>("Doctor", DoctorSchema);

export { DoctorModel, IDoctor };
