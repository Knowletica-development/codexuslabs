import mongoose from "mongoose";
import crypto from "crypto";
import razorpayInstance from "../utils/razorpayConfig.js";
import { CatchAsyncError } from "../middlewares/CatchAsyncError.js";
import ErrorHandler from "../utils/ErrorHandler.js";
import internshipModal from "../models/internshipModal.js";
import paymentModal from "../models/paymentModal.js";

export const initiatePayment = CatchAsyncError(async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { internshipApplicationId } = req.body;

    if (!internshipApplicationId) {
      return next(
        new ErrorHandler("Internship application id is required", 400)
      );
    }

    const application = await internshipModal
      .findOne({
        _id: internshipApplicationId,
        isDeleted: false,
      })
      .session(session);

    if (!application) {
      return next(new ErrorHandler("Internship application not found", 404));
    }

    const alreadyPaid = await paymentModal
      .findOne({
        internshipApplicationId,
        paymentStatus: "paid",
        isDeleted: false,
      })
      .session(session);

    if (alreadyPaid) {
      return next(new ErrorHandler("Payment already completed", 409));
    }

    const paymentDoc = await paymentModal.create(
      [
        {
          internshipApplicationId,
          baseAmount: application.price,
        },
      ],
      { session }
    );

    const payment = paymentDoc[0];

    const order = await razorpayInstance.orders.create({
      amount: payment.totalAmount * 100,
      currency: "INR",
      receipt: `rcpt_${payment._id}`,
      notes: {
        internshipApplicationId: String(internshipApplicationId),
        paymentId: String(payment._id),
      },
    });

    payment.razorpayOrderId = order.id;
    await payment.save({ session });

    await session.commitTransaction();
    session.endSession();

    res.status(201).json({
      success: true,
      data: {
        orderId: order.id,
        amount: payment.totalAmount,
        currency: "INR",
        key: process.env.RAZORPAY_KEY_ID,
        paymentId: payment._id,
      },
    });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    return next(err);
  }
});

export const verifyPayment = CatchAsyncError(async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return next(
        new ErrorHandler("Incomplete payment verification data", 400)
      );
    }

    const payment = await paymentModal
      .findOne({
        razorpayOrderId: razorpay_order_id,
        isDeleted: false,
      })
      .session(session);

    if (!payment) {
      return next(new ErrorHandler("Payment record not found", 404));
    }

    if (payment.paymentStatus === "paid") {
      return res.status(200).json({
        success: true,
        message: "Payment already verified",
      });
    }

    const body = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      payment.paymentStatus = "failed";
      await payment.save({ session });
      await session.commitTransaction();
      session.endSession();
      return next(new ErrorHandler("Invalid payment signature", 400));
    }

    payment.razorpayPaymentId = razorpay_payment_id;
    payment.razorpaySignature = razorpay_signature;
    payment.paymentStatus = "paid";
    await payment.save({ session });

    await internshipModal.updateOne(
      { _id: payment.internshipApplicationId },
      { $set: { applicationStatus: "reviewed" } },
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    res.status(200).json({
      success: true,
      message: "Payment verified successfully",
    });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    return next(err);
  }
});

export const getAllPayments = CatchAsyncError(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const { search, status } = req.query;
  const filter = {};
  if (status) filter.paymentStatus = status;
  if (search) {
    const regex = new RegExp(search, "i");
    filter.applicantName = regex;
  }

  const total = await paymentModal.countDocuments(filter);
  const payments = await paymentModal.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate({
      path: "internshipApplicationId",
      select:
        "fullName email phone collegeName degree durationMonths applicationStatus price",
    })
    .lean();

  res.status(200).json({
    success: true,
    data: payments,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  });
});
