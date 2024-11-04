import mongoose, { Schema, Document } from "mongoose";

interface IAdmission extends Document {
  patient_id: mongoose.Types.ObjectId; // Usar mongoose.Types.ObjectId
  doctor_id: mongoose.Types.ObjectId;
  room_id: mongoose.Types.ObjectId;
  admissioned_at?: Date;
  admissioned_time?: string;
  reason: string;
  observations?: string;
  status: "active" | "finished";
}

const AdmissionSchema = new Schema<IAdmission>(
  {
    patient_id: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },
    doctor_id: {
      type: Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    room_id: {
      type: Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },
    admissioned_at: {
      type: Date,
      validate: {
        validator: function (value: Date) {
          return value <= new Date(); // La fecha no puede ser en el futuro
        },
        message: "La fecha de admisión no puede ser mayor a la fecha actual.",
      },
    },
    admissioned_time: {
      type: String, // Puede ser tipo `String` en formato "HH:mm" o `Date`
      validate: {
        validator: function (value: string) {
          const currentTime = new Date().toISOString().slice(11, 16); // HH:mm formato actual
          return value <= currentTime;
        },
        message: "La hora de admisión no puede ser mayor a la hora actual.",
      },
    },
    reason: {
      type: String,
      required: [true, "El motivo de admisión es obligatorio."],
      trim: true,
    },
    observations: {
      type: String,
      required: false,
      trim: true,
    },
    status: {
      type: String,
      enum: ["active", "finished"],
      default: "active",
    },
  },
  {
    timestamps: true, // createdAt y updatedAt
    versionKey: false,
  }
);

const AdmissionModel = mongoose.model<IAdmission>("Admission", AdmissionSchema);

export { AdmissionModel, IAdmission };
