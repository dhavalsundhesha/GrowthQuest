
import mongoose from "mongoose";

const librarySchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        originalName: {
            type: String,
            required: true,
        },

        storedName: {
            type: String,
            required: true,
        },

        mimeType: {
            type: String,
            required: true,
        },

        size: {
            type: Number,
            required: true,
        },

        fileUrl: {
            type: String,
            required: true,
        },
    },
    { timestamps: true }
);

export default mongoose.model("Library", librarySchema);
