import { body } from "express-validator";
// import { errorMonitor } from "nodemailer";

const userRegistervalidator = () => {
    return [
        body("email").trim().notEmpty().withMessage("Email is required").isEmail().withMessage("Email is invallid"),
        body("username").trim().notEmpty().withMessage("username is required").isLowercase().withMessage("username must be in lowercase").isLength({min: 3}).withMessage("Username msut be at least 3 characters long"),
        body("password").trim().notEmpty().withMessage("Passwoerd can not be empty"),
        body("fullname").optional().trim(),
    ]
}

const userLoginValidator = () => {
    return [
        body("email").optional().isEmail().withMessage("Email is invalid"),
        body("password").notEmpty().withMessage("Password is required")
    ]
}

const userChangeCurrentPasswordValidator = () => {
    return [
        body("oldPassword").notEmpty().withMessage("Old password is required"),
        body("newPassword").notEmpty().withMessage("New password is required")
    ]
}

const userForgotPasswordValidator = () => {
    return [
        body("email").notEmpty().withMessage("Email is required").isEmail().withMessage("Email is invalid")
    ];
};

const userResetPasswordValidator = () => {
    return [
        body("newPassword").notEmpty().withMessage("New password is required")
    ]
};

export { userRegistervalidator, userLoginValidator, userChangeCurrentPasswordValidator, userForgotPasswordValidator, userResetPasswordValidator };