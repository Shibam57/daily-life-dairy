
const ApiError = require("./ApiError");

const sendEmail = async ({ to, subject, html, text }) => {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.BREVO_SENDER_EMAIL;

    if (!apiKey || !senderEmail) {
        throw new ApiError(
            503,
            "Email service is not configured"
        );
    }

    try {
        const response = await fetch(
            "https://api.brevo.com/v3/smtp/email",
            {
                method: "POST",
                headers: {
                    "accept": "application/json",
                    "api-key": apiKey,
                    "content-type": "application/json"
                },
                body: JSON.stringify({
                    sender: {
                        name: "LifeDiary",
                        email: senderEmail
                    },
                    to: [{ email: to }],
                    subject: subject,
                    htmlContent: html,
                    textContent: text
                }),
                signal: AbortSignal.timeout(15000)
            }
        );

        if (!response.ok) {
            const result = await response.json().catch(() => ({}));

            console.error("Brevo API error:", {
                status: response.status,
                code: result.code || "unknown"
            });

            throw new Error("Email provider rejected request");
        }

        console.log("Verification email accepted by Brevo");

    } catch (error) {
        console.error("Email sending failed:", {
            name: error.name,
            code: error.cause?.code || error.code
        });

        throw new ApiError(
            502,
            "Unable to send verification email; please retry registration"
        );
    }
};

module.exports = sendEmail;
