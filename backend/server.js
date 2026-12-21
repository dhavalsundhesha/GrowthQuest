
import dns from "node:dns";

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";
import path from "path";
import jwt from "jsonwebtoken";
import { createServer } from "http";
import { Server } from "socket.io";

import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import goalRoutes from "./routes/goalRoutes.js";
import schedulerRoutes from "./routes/schedulerRoutes.js";
import roadmapRoutes from "./routes/roadmapRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import libraryRoutes from "./routes/libraryRoutes.js";
import achievementRoutes from "./routes/achievementRoutes.js";
import communityRoutes from "./routes/communityRoutes.js";

// FIX MONGODB DNS RESOLUTION
dns.setServers(["8.8.8.8", "1.1.1.1"]);

console.log("Active DNS Servers:", dns.getServers());

dotenv.config();
const app = express();
const httpServer = createServer(app);

const allowedOrigins = [
    "http://localhost:3000",
    "https://growthquest-ai.vercel.app",
    ...(process.env.CLIENT_URL || "")
        .split(",")
        .map(url => url.trim())
        .filter(Boolean)
];

// SOCKET.IO SETUP
const io = new Server(httpServer, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST", "PATCH", "DELETE"]
    }
});

// SOCKET AUTHENTICATION
io.use((socket, next) => {
    try {
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error("Authentication required"));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const userId =
            decoded.userId ||
            decoded._id ||
            decoded.id;

        if (!userId) {
            return next(new Error("Invalid user token"));
        }

        socket.userId = userId.toString();

        next();

    } catch (error) {
        next(new Error("Invalid or expired token"));
    }
});

// SOCKET CONNECTION
io.on("connection", (socket) => {
    socket.join(socket.userId);

    console.log("User connected to GrowthQuest:", socket.userId);

    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.userId);
    });
});

// Make Socket.IO available to Express routes
app.set("io", io);

app.use(
    helmet({
        crossOriginResourcePolicy: {
            policy: "cross-origin"
        }
    })
);

app.use(cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

// BODY PARSER
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(morgan("dev"));

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Welcome to Growth Quest API"
    });
});

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "Growth Quest Backend is running"
    });
});

// API ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/goals", goalRoutes);
app.use("/api/scheduler", schedulerRoutes);
app.use("/api/roadmap", roadmapRoutes);
app.use("/api/ai", aiRoutes);

app.use(
    "/uploads",
    express.static(path.join(process.cwd(), "uploads"))
);

app.use("/api/library", libraryRoutes);
app.use("/api/achievements", achievementRoutes);
app.use("/api/community", communityRoutes);

const PORT = process.env.PORT || 5000;

// START SERVER
const startServer = async () => {
    try {
        await connectDB();

        console.log("MongoDB Ready:", mongoose.connection.readyState);

        httpServer.listen(PORT, () => {
            console.log(`GrowthQuest API running on port ${PORT}`);
            console.log("Socket.IO Real-Time Notifications Ready!");
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
