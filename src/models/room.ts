import { model, Schema, Document } from "mongoose";

interface IRoom extends Document {
  number: string;                
  description?: string;      
  status: 'occupied' | 'available' | 'deleted'; 
}

const RoomSchema = new Schema<IRoom>({
  number: {
    type: String,
    required: true,
    //unique: false,
    min: [21, "El número de la habitación no puede ser menor a 21"],
    max: [51, "El número de la habitación no puede ser mayor a 51"],
    trim: true,
  },
  description: {
    type: String,
    required: false,
    trim: true,
  },
  status: {
    type: String,
    enum: ['occupied', 'available', 'deleted'], 
    required: true,
  },
}, {
  timestamps: true,             
  versionKey: false,           
});

const RoomModel = model<IRoom>("Room", RoomSchema);

export { RoomModel, IRoom };
