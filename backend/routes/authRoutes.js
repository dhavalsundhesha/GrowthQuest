
import express from "express";

import {
    registerUser,
    verifyRegisterOtp,
    loginUser,
    verifyLoginOtp,
    getMyProfile
} from "../controllers/authController.js";

import multer from "multer";
import path from "path";
import fs from "fs";
import protect from "../middleware/authMiddleware.js";
import User from "../models/User.js";

const router = express.Router();


// PROFILE IMAGE UPLOAD DIRECTORY
const uploadDirectory = path.join(
    process.cwd(),
    "uploads",
    "profile"
);

fs.mkdirSync(uploadDirectory, { recursive: true });

// MULTER STORAGE
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        const filename = `profile-${req.user.userId}-${Date.now()}${extension}`;

        cb(null, filename);
    }
});

// IMAGE VALIDATION
const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Only JPG, PNG and WEBP images are allowed."));
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});


router.post("/register", registerUser);

router.post("/verify-register-otp", verifyRegisterOtp);

router.post("/login", loginUser);

router.post("/verify-login-otp", verifyLoginOtp);

// GET LOGGED-IN USER
router.get("/me", protect, getMyProfile);

// UPLOAD PROFILE IMAGE
router.patch(
    "/profile/image",
    protect,
    upload.single("profileImage"),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a profile image."
                });
            }

            const user = await User.findByIdAndUpdate(
                req.user.userId,
                {
                    profileImage: `/uploads/profile/${req.file.filename}`
                },
                {
                    new: true,
                    runValidators: true
                }
            ).select("name profileImage");

            if (!user) {
                fs.unlinkSync(req.file.path);

                return res.status(404).json({
                    success: false,
                    message: "User not found."
                });
            }

            res.json({
                success: true,
                message: "Profile image uploaded successfully.",
                profileImage: user.profileImage,
                user
            });

        } catch (error) {
            if (req.file && fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }

            res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }
);

export default router;
