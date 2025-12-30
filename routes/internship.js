import express from "express";
import { multerMiddleware } from "../utils/multerConfig.js";
import {
  createInternship,
  getAllInternships,
} from "../controllers/internship.js";

const internshipRouter = express.Router();

internshipRouter.post(
  "/create",
  multerMiddleware([{ name: "resumeUrl", maxCount: 1 }]),
  createInternship
);

internshipRouter.get("/all-internship", getAllInternships);

export default internshipRouter;
