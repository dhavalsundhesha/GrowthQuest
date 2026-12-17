
import User from "../models/User.js";
import PendingVerification from "../models/PendingVerification.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";

import { sendVerificationOtp } from "../services/emailService.js";
import { verifyGoogleToken } from "../services/googleService.js";

const createToken = (userId) => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is missing");
    }

    return jwt.sign(
        { userId },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
    );
};

const hashOtp = (otp) => {
    return crypto
        .createHmac("sha256", process.env.JWT_SECRET)
        .update(otp)
        .digest("hex");
};

const generateOtp = () => {
    return crypto.randomInt(100000, 1000000).toString();
};

const sendOtp = async (data) => {
    const otp = generateOtp();

    const existingPending = await PendingVerification.findOne({
        email: data.email
    });

    // Prevent repeated OTP emails within 60 seconds.
    if (
        existingPending &&
        Date.now() - new Date(existingPending.lastSentAt).getTime() < 60000
    ) {
        const error = new Error("Please wait 60 seconds before requesting another OTP.");
        error.statusCode = 429;
        throw error;
    }

    await PendingVerification.findOneAndUpdate(
        { email: data.email },
        {
            ...data,
            otpHash: hashOtp(otp),
            expiresAt: new Date(Date.now() + 5 * 60 * 1000),
            attempts: 0,
            lastSentAt: new Date()
        },
        {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true
        }
    );

    try {
        await sendVerificationOtp(data.email, otp);
    } catch (error) {
        await PendingVerification.deleteOne({ email: data.email });
        throw error;
    }
};

const verifyOtpRecord = async (email, otp, purpose) => {
    const pending = await PendingVerification.findOne({
        email,
        purpose
    });

    if (!pending) {
        return { error: "OTP request not found. Please try again." };
    }

    if (pending.expiresAt.getTime() <= Date.now()) {
        await PendingVerification.deleteOne({ _id: pending._id });
        return { error: "OTP expired. Please request a new OTP." };
    }

    if (pending.attempts >= 5) {
        await PendingVerification.deleteOne({ _id: pending._id });
        return { error: "Too many incorrect attempts. Please request a new OTP." };
    }

    const submittedHash = hashOtp(String(otp));

    const valid = crypto.timingSafeEqual(
        Buffer.from(pending.otpHash, "hex"),
        Buffer.from(submittedHash, "hex")
    );

    if (!valid) {
        pending.attempts += 1;
        await pending.save();

        return {
            error: `Incorrect OTP. ${5 - pending.attempts} attempts remaining.`
        };
    }

    return { pending };
};

// SIGNUP: VERIFY GOOGLE + SEND OTP
export const registerUser = async (req, res) => {
    try {
        const { name, password, idToken } = req.body;

        if (!name || !password || !idToken) {
            return res.status(400).json({
                success: false,
                message: "Name, password and Google account are required."
            });
        }

        if (name.trim().length < 2 || name.trim().length > 60) {
            return res.status(400).json({
                success: false,
                message: "Name must be between 2 and 60 characters."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters."
            });
        }

        const google = await verifyGoogleToken(idToken);

        const existingUser = await User.findOne({
            email: google.email
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "This Google email is already registered. Please login."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        await sendOtp({
            purpose: "signup",
            name: name.trim(),
            email: google.email,
            passwordHash,
            googleId: google.googleId
        });

        return res.status(200).json({
            success: true,
            message: "OTP sent to your selected Google email.",
            email: google.email
        });

    } catch (error) {
        console.error("Register error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Registration OTP could not be sent."
        });
    }
};

// VERIFY SIGNUP OTP + CREATE ACCOUNT
export const verifyRegisterOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp || !/^\d{6}$/.test(String(otp))) {
            return res.status(400).json({
                success: false,
                message: "Valid email and 6-digit OTP are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const result = await verifyOtpRecord(
            normalizedEmail,
            otp,
            "signup"
        );

        if (result.error) {
            return res.status(400).json({
                success: false,
                message: result.error
            });
        }

        const pending = result.pending;

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            await PendingVerification.deleteOne({ _id: pending._id });

            return res.status(409).json({
                success: false,
                message: "This email is already registered. Please login."
            });
        }

        const user = await User.create({
            name: pending.name,
            email: pending.email,
            password: pending.passwordHash,
            googleId: pending.googleId,
            emailVerified: true
        });

        await PendingVerification.deleteOne({ _id: pending._id });

        const token = createToken(user._id);

        return res.status(201).json({
            success: true,
            message: "Email verified. Account created successfully.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                totalXP: user.totalXP,
                currentLevel: user.currentLevel
            }
        });

    } catch (error) {
        console.error("Signup OTP verification error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Could not verify signup OTP."
        });
    }
};

// LOGIN: VERIFY GOOGLE + PASSWORD + SEND OTP
export const loginUser = async (req, res) => {
    try {
        const { password, idToken } = req.body;

        if (!password || !idToken) {
            return res.status(400).json({
                success: false,
                message: "Password and Google account are required."
            });
        }

        const google = await verifyGoogleToken(idToken);

        const user = await User.findOne({
            email: google.email
        }).select("+password");

        if (!user || !user.password) {
            return res.status(401).json({
                success: false,
                message: "Account not found. Please register first."
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        if (user.googleId && user.googleId !== google.googleId) {
            return res.status(401).json({
                success: false,
                message: "This Google account does not match your account."
            });
        }

        // Link Google identity to an existing account after
        // verifying both its email and GrowthQuest password.
        if (!user.googleId) {
            user.googleId = google.googleId;
            await user.save();
        }

        await sendOtp({
            purpose: "login",
            email: user.email,
            userId: user._id,
            googleId: google.googleId
        });

        return res.json({
            success: true,
            message: "Login OTP sent to your Google email.",
            email: user.email
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Login OTP could not be sent."
        });
    }
};

// VERIFY LOGIN OTP + ISSUE JWT
export const verifyLoginOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp || !/^\d{6}$/.test(String(otp))) {
            return res.status(400).json({
                success: false,
                message: "Valid email and 6-digit OTP are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const result = await verifyOtpRecord(
            normalizedEmail,
            otp,
            "login"
        );

        if (result.error) {
            return res.status(400).json({
                success: false,
                message: result.error
            });
        }

        const pending = result.pending;

        const user = await User.findById(pending.userId);

        if (!user || user.email !== normalizedEmail) {
            await PendingVerification.deleteOne({ _id: pending._id });

            return res.status(401).json({
                success: false,
                message: "Account not found. Please login again."
            });
        }

        await PendingVerification.deleteOne({ _id: pending._id });

        const token = createToken(user._id);

        return res.json({
            success: true,
            message: "Login successful. Email OTP verified.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                totalXP: user.totalXP,
                currentLevel: user.currentLevel
            }
        });

    } catch (error) {
        console.error("Login OTP verification error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Could not verify login OTP."
        });
    }
};

// GET PROFILE
export const getMyProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user.userId)
            .select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.json({
            success: true,
            user
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Could not load profile"
        });
    }
};
