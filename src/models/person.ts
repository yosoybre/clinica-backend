import { model, Schema, Document } from "mongoose";

interface IPerson extends Document {
  name: string;
  last_name: string;
  second_last_name?: string;
  date_of_birth: string;
  roles: string[];
}


const PersonSchema = new Schema({
  name: {
    type: String,
    required: true,
    match: [/^[A-Za-z\s]+$/, 'El nombre debe contener sólo letras.'],
  },
  last_name: {
    type: String,
    required: true,
    match: [/^[A-Za-z\s]+$/, 'El  apellido debe contener sólo letras.'],
  },
  second_last_name: {
    type: String,
    required: false,
    match: [/^[A-Za-z\s]+$/, 'El  apellido debe contener sólo letras.'],
  },
  date_of_birth: {
    type: Date,
    required: true,
  },
  roles: {
    type: [String],
    required: false,
  }
  
});

const PersonModel = model<IPerson>("Country", PersonSchema);

export { PersonModel, IPerson };
