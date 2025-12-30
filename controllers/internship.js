import mongoose from "mongoose";
import fs from "fs";
import { CatchAsyncError } from "../middlewares/CatchAsyncError.js";
import ErrorHandler from "../utils/ErrorHandler.js";
import internshipModal from "../models/internshipModal.js";
import cloudinary from "../utils/cloudinaryConfig.js";


export const createInternship = CatchAsyncError(async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  let localFilePath;

  try {
    const {
      fullName,
      email,
      phone,
      collegeName,
      degree,
      graduationYear,
      skills,
      portfolioUrl,
      linkedInUrl,
      internshipStartDate,
      durationMonths,
    } = req.body;

    if (!fullName) throw new ErrorHandler("Full name is required", 400);
    if (!email) throw new ErrorHandler("Email is required", 400);
    if (!phone) throw new ErrorHandler("Phone number is required", 400);
    if (!collegeName) throw new ErrorHandler("College name is required", 400);
    if (!degree) throw new ErrorHandler("Degree is required", 400);
    if (!graduationYear) throw new ErrorHandler("Graduation year is required", 400);
    if (!skills || (Array.isArray(skills) && skills.length === 0)) throw new ErrorHandler("Skills are required", 400);
    if (!internshipStartDate) throw new ErrorHandler("Internship start date is required", 400);
    if (!durationMonths) throw new ErrorHandler("Duration is required", 400);
    if (![3, 6, 12].includes(Number(durationMonths))) throw new ErrorHandler("Invalid duration selected", 400);
    if (!req.files?.resumeUrl?.[0]) throw new ErrorHandler("Resume file is required", 400);

    const existingApplication = await internshipModal.findOne({
      email,
      isDeleted: false,
    });

    if (existingApplication) throw new ErrorHandler("Application already exists with this email", 409);

    localFilePath = req.files.resumeUrl[0].path;

    const uploadResult = await cloudinary.uploader.upload(localFilePath, {
      folder: "internship_resumes",
      resource_type: "raw",
    });

    if (!uploadResult?.secure_url) throw new ErrorHandler("Resume upload failed", 500);

    const application = await internshipModal.create(
      [
        {
          fullName,
          email,
          phone,
          collegeName,
          degree,
          graduationYear,
          skills: Array.isArray(skills) ? skills : skills.split(","),
          resumeUrl: uploadResult.secure_url,
          portfolioUrl,
          linkedInUrl,
          internshipStartDate,
          durationMonths,
        },
      ],
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    res.status(201).json({
      success: true,
      message: "Internship application submitted successfully",
      data: application[0],
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error; 
  } finally {
    if (localFilePath && fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
  }
});

export const getAllInternships = CatchAsyncError(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const { search, status } = req.query;
  const filter = { isDeleted: false };
  if (status) filter.applicationStatus = status;
  if (search) {
    const regex = new RegExp(search, "i");
    filter.$or = [{ fullName: regex }, { email: regex }, { collegeName: regex }];
  }

  const total = await internshipModal.countDocuments(filter);
  const internships = await internshipModal.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  res.status(200).json({
    success: true,
    data: internships,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  });
});
