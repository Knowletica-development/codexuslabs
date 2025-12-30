import mongoose from "mongoose";

const internshipApplicationSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email"],
    },

    phone: {
      type: String,
      required: true,
      match: [/^[6-9]\d{9}$/, "Invalid Indian phone number"],
    },

    collegeName: {
      type: String,
      required: true,
      trim: true,
    },

    degree: {
      type: String,
      required: true,
      trim: true,
    },

    graduationYear: {
      type: Number,
      required: true,
    },

    skills: {
      type: [String],
      required: true,
    },

    resumeUrl: {
      type: String,
      required: true,
    },

    portfolioUrl: {
      type: String,
    },

    linkedInUrl: {
      type: String,
    },

    internshipStartDate: {
      type: Date,
      required: true,
    },

    durationMonths: {
      type: Number,
      required: true,
      enum: [3, 6, 12],
    },

    price: {
      type: Number,
      required: true,
      immutable: true,
    },

    applicationStatus: {
      type: String,
      enum: ["pending", "reviewed", "selected", "rejected"],
      default: "pending",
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

internshipApplicationSchema.pre("validate", function () {
  console.log("🧾 pre-validate hook running for InternshipApplication, durationMonths =", this.durationMonths);

  const pricing = {
    3: 5000,
    6: 10000,
    12: 20000,
  };

  if (this.durationMonths && Object.prototype.hasOwnProperty.call(pricing, this.durationMonths)) {
    this.price = pricing[this.durationMonths];
    console.log("🧾 price set to", this.price);
  } else {
    console.log("🧾 durationMonths missing/invalid, price not set");
  }
});

export default mongoose.model(
  "InternshipApplication",
  internshipApplicationSchema
);
