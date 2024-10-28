import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import * as dotenv from "dotenv";
import { IUser, UserModel } from "../models/user";
import { PersonModel } from "../models/person";
dotenv.config();
const router = express.Router();
const JWT_SECRET = process.env.MONGO_URL;

// Registro
router.post("/register", async (req, res) => {
  const { email, person_id, login_methods } = req.body;

  try {
    const person = await PersonModel.findById(person_id);

    const { data, status, message } = await checkLoginMethodsOnRegister(
      req.body
    );

    if (!status) {
      return res.status(401).json({
        message,
      });
    }

    if (!person) {
      return res.status(401).json({
        message:
          "No es posible registrar al usuario porque la persona no existe",
      });
    }

    const user = new UserModel({
      email,
      person_id,
      login_methods,
      ...data,
    });
    await user.save();
    res.status(201).json({ message: "Usuario registrado" });
  } catch (error) {
    res.status(500).json({ message: "Error en el registro", error });
  }
});

// Inicio de sesión
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await UserModel.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Usuario no autorizado" });
    }
    /*
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Contraseña incorrecta" });
    }*/

    const token = jwt.sign({ id: user._id }, JWT_SECRET as string);
    res.json({ token });
  } catch (error) {
    res.status(500).json({ error: "Error en el inicio de sesión" });
  }
});

const checkLoginMethodsOnRegister = async ({
  login_methods,
  email,
  password,
  code,
}: IUser): Promise<{ status: boolean; message?: string; data?: any }> => {
  if (!login_methods?.length) {
    return Promise.resolve({
      status: false,
      message: "Es necesario indicar los métodos de inicio de sesión",
    });
  }

  let data = {};

  if (login_methods.includes("credentials")) {
    if (!email || !password) {
      return Promise.resolve({
        status: false,
        message:
          "Para hacer inicio de sesión mediante email y contraseña es necesario indicar estos campos.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    data = { ...data, password: hashedPassword, email };
  }

  if (login_methods.includes("code")) {
    if (!code) {
      return Promise.resolve({
        status: false,
        message:
          "Para hacer inicio de sesión mediante código es necesario indicar este campo.",
      });
    }

    if (!/^\d{6}$/.test(code)) {
      return Promise.resolve({
        status: false,
        message: "El código debe contener exactamente 6 dígitos.",
      });
    }

    const existingUser = await UserModel.findOne({ code });
    if (existingUser) {
      return Promise.resolve({
        status: false,
        message: "El código ya está en uso por otro usuario.",
      });
    }

    data = { code };
  }

  return Promise.resolve({ status: true, data });
};

export default router;
