import mongoose, { Schema, Document } from "mongoose";

interface IAdmission extends Document {
  patient_id: mongoose.Types.ObjectId; // Usar mongoose.Types.ObjectId
  doctor_id: mongoose.Types.ObjectId;
  room_id: mongoose.Types.ObjectId;
  admissioned_at?: Date;
  payment_status: "paid" | "unpaid";
  admissioned_time?: string;
  reason: string;
  observations?: string;
  status: "active" | "finished" | "deleted";
  finished_at?: Date;
  finished_time?: string;
}

const AdmissionSchema = new Schema<IAdmission>(
  {
    patient_id: {
      type: Schema.Types.ObjectId,
      ref: "Person",
      required: true,
    },
    doctor_id: {
      type: Schema.Types.ObjectId,
      ref: "Person",
      required: true,
    },
    room_id: {
      type: Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },
    admissioned_at: { type: Date, required: true },
    admissioned_time: {
      type: Date,
      required: true,
      /*validate: {
        validator: function (this: any, value: string): boolean {
          const admissionedAt = this.admissioned_at; 
          const admissionDateTime = new Date(`${admissionedAt}T${value}:00`);
          return admissionDateTime <= new Date(); 
        },
        message: "La hora de admisión no puede ser mayor a la hora actual.",
      },*/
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
      enum: ["active", "finished", "deleted"],
      default: "active",
    },
    payment_status: {
      type: String,
      enum: ["paid", "unpaid"],
      default: "unpaid",
    },
    finished_at: {
      type: Date,
      required: false,
    },
    finished_time: {
      type: Date,
      required: false,
    },
  },
  {
    timestamps: true, // createdAt y updatedAt
    versionKey: false,
  }
);

const AdmissionModel = mongoose.model<IAdmission>("Admission", AdmissionSchema);

export { AdmissionModel, IAdmission };
