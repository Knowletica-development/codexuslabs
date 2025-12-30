import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    internshipApplicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InternshipApplication",
      required: true,
      index: true,
    },

    baseAmount: {
      type: Number,
      required: true,
    },

    gstPercentage: {
      type: Number,
      default: 18,
      immutable: true,
    },

    gstAmount: {
      type: Number,
      required: true,
    },

    totalAmount: {
      type: Number,
      required: true,
    },

    razorpayOrderId: {
      type: String,
      index: true,
    },

    razorpayPaymentId: {
      type: String,
    },

    razorpaySignature: {
      type: String,
    },

    paymentStatus: {
      type: String,
      enum: ["created", "paid", "failed", "refunded"],
      default: "created",
      index: true,
    },

    paymentMethod: {
      type: String,
    },

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

paymentSchema.pre("validate", function () {

  if (!this.baseAmount) {
    return;
  }

  this.gstAmount = Math.round((this.baseAmount * this.gstPercentage) / 100);
  this.totalAmount = this.baseAmount + this.gstAmount;

});


export default mongoose.model("Payment", paymentSchema);
