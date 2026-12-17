
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 60
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true,
            minlength: 8,
            select: false
        },

        // Google account ID
        googleId: {
            type: String,
            unique: true,
            sparse: true,
            default: undefined
        },

        // Existing accounts remain verified.
        // New accounts will be created only after OTP verification.
        emailVerified: {
            type: Boolean,
            default: true
        },

        totalXP: {
            type: Number,
            default: 0
        },

        currentLevel: {
            type: Number,
            default: 1
        },

        streak: {
            type: Number,
            default: 0
        },

        profileVisibility: {
            type: String,
            enum: ["public", "private"],
            default: "public"
        },

        profileImage: {
            type: String,
            default: ""
        },

        followRequests: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],

        acceptedConnections: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],

        followers: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],

        following: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ]
    },
    {
        timestamps: true
    }
);

const User = mongoose.model("User", userSchema);

export default User;
