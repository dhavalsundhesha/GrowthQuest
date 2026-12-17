
import mongoose from "mongoose";

const availabilitySchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },
        dailyStartTime: {
            type: String,
            default: "14:30"
        },
        dailyEndTime: {
            type: String,
            default: "22:00"
        },
        unavailableSlots: [
            {
                startTime: String,
                endTime: String
            }
        ],
        holidays: {
            type: [String],
            default: ["Saturday", "Sunday"]
        },
        availableDays: {
            type: [String],
            default: ["Saturday", "Sunday"]
        }
    },
    { timestamps: true }
);

const UserAvailability = mongoose.model(
    "UserAvailability",
    availabilitySchema
);

export default UserAvailability;
