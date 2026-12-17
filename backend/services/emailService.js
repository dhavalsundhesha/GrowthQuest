
import nodemailer from "nodemailer";

export const sendVerificationOtp = async (email, otp) => {
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    if (!emailUser || !emailPass) {
        throw new Error("Email credentials are missing in .env");
    }

    // Create transporter only when sending email.
    // This ensures dotenv has already loaded the credentials.
    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: emailUser,
            pass: emailPass
        }
    });

    const mailOptions = {
        from: `"GrowthQuest" <${emailUser}>`,
        to: email,
        subject: "Verify your GrowthQuest account",

        text: `Your GrowthQuest verification OTP is ${otp}. It is valid for 5 minutes. Do not share this OTP with anyone.`,

        html: `
            <div style="font-family: Arial; max-width: 500px; margin: auto; padding: 25px;">
                <h2 style="color: #4f46e5;">Welcome to GrowthQuest!</h2>
                <p>Your verification OTP is:</p>
                <h1 style="letter-spacing: 8px;">${otp}</h1>
                <p>This OTP expires in 5 minutes.</p>
                <p>Never share your OTP with anyone.</p>
                <p>— GrowthQuest Team</p>
            </div>
        `
    };

    const result = await transporter.sendMail(mailOptions);

    console.log("Verification email sent:", result.messageId);

    return result;
};
