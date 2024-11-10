import { model, Schema, Document, Types } from "mongoose";
import mongoose from "mongoose";

interface IDoctor extends Document {
  person_id: Types.ObjectId;  // Cambiado a Types.ObjectId para que coincida con el esquema
  specialities: string[];
  professional_license?: string;
  deleted?: boolean;
  created_by?: Types.ObjectId;  // ID del usuario que crea el registro
  updated_by?: Types.ObjectId;  // ID del usuario que actualiza el registro
}

const DoctorSchema = new Schema(
  {
    person_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
      required: true,
      validate: {
        validator: async function (value: Types.ObjectId) {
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
      default: false,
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
    timestamps: true, // Agrega createdAt y updatedAt automáticamente
    versionKey: false, // Desactiva __v
  }
);

DoctorSchema.pre('save', function (next) {
  const doctor = this as IDoctor;
  if (doctor.isModified()) {
    // doctor.updated_by = usuarioActualID; // Asigna el ID del usuario actual
  }
  next();
});

const DoctorModel = model<IDoctor>("Doctor", DoctorSchema);

export { DoctorModel, IDoctor };
