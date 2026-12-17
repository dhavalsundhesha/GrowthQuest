
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";

import Library from "../models/Library.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

const uploadDir = path.join(process.cwd(), "uploads", "library");

fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        cb(null, `${crypto.randomUUID()}${extension}`);
    },
});

const allowedExtensions = [".pdf", ".txt", ".doc", ".docx"];

const upload = multer({
    storage,

    limits: {
        fileSize: 10 * 1024 * 1024,
    },

    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        if (!allowedExtensions.includes(extension)) {
            return cb(new Error("Only PDF, TXT, DOC and DOCX files are allowed."));
        }

        cb(null, true);
    },
});

// GET ALL USER FILES
router.get("/all", async (req, res) => {
    try {
        const files = await Library.find({
            userId: req.user.userId,
        }).sort({ createdAt: -1 });

        res.json({
            success: true,
            count: files.length,
            files,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to load library files.",
        });
    }
});

// UPLOAD FILE
router.post("/upload", (req, res, next) => {
    upload.single("file")(req, res, (error) => {
        if (error) {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        next();
    });
}, async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a file.",
            });
        }

        const file = await Library.create({
            userId: req.user.userId,
            originalName: req.file.originalname,
            storedName: req.file.filename,
            mimeType: req.file.mimetype,
            size: req.file.size,
            fileUrl: `/uploads/library/${req.file.filename}`,
        });

        res.status(201).json({
            success: true,
            message: "File uploaded successfully.",
            file,
        });
    } catch (error) {
        if (req.file) {
            fs.promises.unlink(req.file.path).catch(() => { });
        }

        res.status(500).json({
            success: false,
            message: "File upload failed.",
        });
    }
});

// DELETE USER FILE
router.delete("/:id", async (req, res) => {
    try {
        const file = await Library.findOne({
            _id: req.params.id,
            userId: req.user.userId,
        });

        if (!file) {
            return res.status(404).json({
                success: false,
                message: "File not found.",
            });
        }

        const filePath = path.join(uploadDir, file.storedName);

        await Library.deleteOne({ _id: file._id });

        await fs.promises.unlink(filePath).catch(() => { });

        res.json({
            success: true,
            message: "File deleted successfully.",
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to delete file.",
        });
    }
});

export default router;
