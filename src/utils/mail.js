import Mailgen from "mailgen";
import nodemailer from "nodemailer";

const sendEmail = async (options) => {
    const mailGenerator = new Mailgen({
        theme: "default",
        product: {
            name: "Task Manager",
            link:  "https://taskmanagelink.com"
        }
    })

    const emailTextual = mailGenerator.generatePlaintext( options.mailgenContent)

    const emailHtml = mailGenerator.generate(options.mailgenContent)

    const tranporter = nodemailer.createTransport({
        host: process.env.MAILTRAP_SMTP_HOST,
        port: process.env.MAILTRAP_SMTP_PORT,
        auth: {
            user: process.env.MAILTRAP_SMTP_USER,
            pass: process.env.MAILTRAP_SMTP_PASS
        }
    })

    const mail = {
        from: "mail.taskmanager@example.com",
        to: options.email,
        subject: options.subject,
        text: emailTextual,
        html: emailHtml
    }

    try {
        await tranporter.sendMail(mail)
    } catch (error) {
        console.error("Email service failed")
        console.error("Error: ", error)
    }
}

const emailVerificationMailgenContent = (username, verficationUrl) => {
    return {
        body: {
            name: username,
            intro: "Welcome to our app we are excited to have you on board.",
            action: {
                instructions: "To verify your email please click on the following button",
                button: {
                    color: "#1aa5af",
                    text: "verify your email",
                    link: verficationUrl,
                },
            },
            outro: "Need help, or have question? Just reply to this email, we did love to help",
        },
    };
};


const forgotPasswordMailgenContent = (username, passwordResetUrl) => {
    return {
        body: {
            name: username,
            intro: "We got a request to reset the password of your account.",
            action: {
                instructions: "To reset your password click on the following button or link",
                button: {
                    color: "#dd7e52",
                    text: "Rest password",
                    link: passwordResetUrl,
                },
            },
            outro: "Need help, or have question? Just reply to this email, we did love to help",
        },
    };
};

export { emailVerificationMailgenContent, forgotPasswordMailgenContent, sendEmail }

