
export const sendVerificationOtp = async (email, otp) => {
    const apiKey = process.env.RESEND_API_KEY;

    if (!apiKey) {
        throw new Error("RESEND_API_KEY is missing in environment variables");
    }

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from: "GrowthQuest <onboarding@resend.dev>",
            to: [email],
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
        })
    });

    const result = await response.json();

    if (!response.ok) {
        console.error("Resend email error:", result);
        throw new Error(result.message || "Failed to send verification email");
    }

    console.log("Verification email sent:", result.id);
    return result;
};
