
export const sendVerificationOtp = async (email, otp) => {
    const scriptUrl = process.env.GOOGLE_SCRIPT_URL;
    const secret = process.env.GQ_SECRET;

    if (!scriptUrl || !secret) {
        throw new Error(
            "Google Apps Script environment variables are missing."
        );
    }

    try {
        const response = await fetch(scriptUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                secret,
                email,
                otp
            }),
            redirect: "follow",
            signal: AbortSignal.timeout(30000)
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            console.error("Google Apps Script error:", result);
            throw new Error(
                result.message || "OTP email delivery failed."
            );
        }

        console.log("GrowthQuest OTP email sent successfully.");

        return result;

    } catch (error) {
        console.error("OTP email service error:", error.message);
        throw error;
    }
};
