
import mongoose from "mongoose";

const pdfQuizSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        libraryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Library",
            required: true
        },

        fileName: {
            type: String,
            required: true
        },

        questions: [
            {
                question: {
                    type: String,
                    required: true
                },

                topic: {
                    type: String,
                    default: "General",
                    trim: true
                },

                options: {
                    type: [String],
                    required: true
                },

                answerIndex: {
                    type: Number,
                    required: true
                },

                explanation: {
                    type: String,
                    default: ""
                }
            }
        ],

        status: {
            type: String,
            enum: ["pending", "submitted"],
            default: "pending"
        },

        selectedAnswers: {
            type: [Number],
            default: []
        },

        score: {
            type: Number,
            default: null
        },

        xpAwarded: {
            type: Number,
            default: 0
        },

        submittedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

export default mongoose.model("PDFQuiz", pdfQuizSchema);
