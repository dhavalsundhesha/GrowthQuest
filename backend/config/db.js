
import mongoose from "mongoose";

const connectDB = async () => {
    try {
        if (!process.env.MONGODB_URI) {
            throw new Error("MONGODB_URI is missing in .env file");
        }

        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 10000,
            connectTimeoutMS: 10000
        });

        console.log("MongoDB Connected:", mongoose.connection.host);
        console.log("MongoDB Ready State:", mongoose.connection.readyState);

    } catch (error) {
        console.error("MongoDB Connection Failed:", error.message);
        throw error;
    }
};

export default connectDB;
