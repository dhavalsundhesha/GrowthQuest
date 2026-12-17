
import mongoose from "mongoose";

const pendingVerificationSchema = new mongoose.Schema(
    {
        purpose: {
            type: String,
            enum: ["signup", "login"],
            required: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        },

        name: {
            type: String,
            trim: true
        },

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },

        passwordHash: {
            type: String
        },

        googleId: {
            type: String
        },

        otpHash: {
            type: String,
            required: true
        },

        expiresAt: {
            type: Date,
            required: true
        },

        attempts: {
            type: Number,
            default: 0
        },

        lastSentAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

pendingVerificationSchema.index(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
);

const PendingVerification = mongoose.model(
    "PendingVerification",
    pendingVerificationSchema
);

export default PendingVerification;
