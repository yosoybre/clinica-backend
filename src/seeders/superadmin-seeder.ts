import mongoose from 'mongoose';
import { UserModel } from '../models/user'; 
import { PersonModel } from '../models/person'; 
import * as dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

// Cargar variables de entorno
dotenv.config();

const seedSuperadmin = async () => {
  try {
    const dbUrl = process.env.MONGO_URL;
    if (!dbUrl) {
      throw new Error('La variable de entorno MONGODB_URL no está definida.');
    }

    // Conectar a la base de datos
    await mongoose.connect(dbUrl);

    // Verificar si ya existe un usuario con el correo "superadmin@example.com"
    const existingUser = await UserModel.findOne({ email: "superadmin@clinicasanmartin.com" });

    if (existingUser) {
      console.log("El usuario ya existe. No se creará un nuevo superadmin.");
      return; 
    }

    // Crear la persona si no existe el usuario
    const person = await PersonModel.create({
      name: "Super",
      last_name: "Admin",
      second_last_name: " ",
      full_name: " ",
      date_of_birth: new Date("1990-05-20"),
      roles: ["admin", "user"],
      gender: 'female',
    });

    // Encriptar la contraseña antes de guardarla en el usuario
    const hashedPassword = await bcrypt.hash("951753", 10);

    const user = await UserModel.create({
      person_id: person._id, 
      email: "superadmin@clinicasanmartin.com",
      password: hashedPassword, 
      code: '951753',
      login_methods: ["credentials", "code"]
    });

    console.log("Usuario y persona creados exitosamente", user, person);
  } catch (error) {
    console.error("Error al ejecutar el seeder de superadmin:", error);
  } finally {
    // Cerrar la conexión con la base de datos
    await mongoose.connection.close();
  }
};

seedSuperadmin();
