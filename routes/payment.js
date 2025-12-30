import express from "express";
import {
  getAllPayments,
  initiatePayment,
  verifyPayment,
} from "../controllers/payment.js";

const paymentRouter = express.Router();

paymentRouter.post("/initiate-payment", initiatePayment);

paymentRouter.post("/verify-payment", verifyPayment);

paymentRouter.get("/all-payment", getAllPayments);

export default paymentRouter;
