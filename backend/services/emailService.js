
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS?.replace(/\s+/g, "")
    }
});

export const sendVerificationOtp = async (email, otp) => {
    try {
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            throw new Error("Gmail SMTP credentials are missing.");
        }

        const info = await transporter.sendMail({
            from: `"GrowthQuest" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: "Verify your GrowthQuest account",

            text: `Your GrowthQuest verification OTP is ${otp}. It is valid for 5 minutes. Do not share this OTP with anyone.`,

            html: `
                <div style="font-family:Arial;max-width:500px;margin:auto;padding:25px;">
                    <h2 style="color:#7c3aed;">Welcome to GrowthQuest!</h2>
                    <p>Your verification OTP is:</p>
                    <h1 style="letter-spacing:8px;color:#7c3aed;">${otp}</h1>
                    <p>This OTP expires in 5 minutes.</p>
                    <p>Never share your OTP with anyone.</p>
                    <p>— GrowthQuest Team</p>
                </div>
            `
        });

        console.log("OTP email sent:", info.messageId);
        return info;

    } catch (error) {
        console.error("Gmail SMTP error:", error.message);
        throw error;
    }
};
