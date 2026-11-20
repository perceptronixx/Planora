import {User} from "../models/user.models.js";
import { ApiResponse } from "../utils/api_response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { emailVerificationMailgenContent, forgotPasswordMailgenContent, sendEmail } from "../utils/mail.js";
import crypto from crypto;

const generateAccessAndRefreshTokens = async (userId) => {
    try {
        const user = await User.findById(userId)
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        user.refreshToken = refreshToken
        await user.save({validateBeforeSave: false})
        return {accessToken, refreshToken}
    } catch (error) {
        throw new ApiError ("wrong access token", error);
    }
}

const registerUser = asyncHandler(async (req, res) => {
    console.log("REGISTER ROUTE HIT");
    const {email, username, password, role} = req.body

    console.log("BODY:", req.body);

    const existedUser = await User.findOne({
        $or: [{username}, {email}]
    })
    console.log("user found", existedUser)
    if (existedUser) {
        throw new ApiError(409, "user already existed", [])
    }

    const user = await User.create({
        email,
        password,
        username,
        isEmailVerified: false
    })

    const {unHashedToken, hashedToken, tokenExpiry} = user.generateTemporaryToken();

    user.emailVerificationToken = hashedToken
    user.emailVerificationExpiry = tokenExpiry

    await user.save({validateBeforeSave: false})

    await sendEmail({
        email: user?.email,
        subject: "Please verify your email",
        mailgenContent: emailVerificationMailgenContent(
            user.username,
            `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`,
        )
    })

    const createdUser = await User.findById(user._id).select(
        "-password -refreshToken -emailVerificationToken -emailVerficationExpiry",
    );

    if(!createdUser) {
        throw new ApiError(500, "Something went wrong while registring a user")
    }

    return res.status(201).json(
        new ApiResponse(200, {user: createdUser}, "user registered")
    )
});


const login = asyncHandler(async (req, res) => {
    const {email, password, username} = req.body

    if(!email) {
        throw new ApiError(400, "email is required")
    }

    const user = await User.findOne({ email });

    if(!user) {
        throw new ApiError(400, "user does not exist")
    }

    const isPasswordValid = await user.isPasswordCorrect(password)

    if(!isPasswordValid) {
        throw new ApiError(400, "Invalid credentials");
    }

    const {accessToken, refreshToken} = await generateAccessAndRefreshTokens(user._id);

    const loggedInUser = await User.findById(user._id).select(
        "-password -refreshToken -emailVerificationToken -emailVerficationExpiry",
    );

    const  options = {
        httpOnly: true,
        secure: true
    }

    return res.status(200).cookie("accessToken", accessToken, options).cookie("refreshToken", refreshToken, options).json(
        new ApiResponse (
            200,
            {
                user:  loggedInUser,
                accessToken,
                refreshToken
            },
            "user logged in successfully"
        )
    )


});

const logoutUser = asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                refreshToken: ""
            }
        },
        {
            new: true
        }
    )
    const options = {
        httpOnly: true,
        secure: true
    }
    return res.status(200).clearCookie("accessToken", options).clearCookie("refreshtoken", options).json(new ApiResponse(200, {}, "User logged out"));
})


const getCurrentUser = asyncHandler(async (req, res) => {
    return res.status(200).json(new ApiResponse(200, req.user, "Current user fetched successfully"))
});
 
const verifyUser = asyncHandler(async (req, res) => {
    const {verificationToken} = req.params

    if (!verificationToken) {
        throw new ApiError(400, "Verification token is missing")
    }

    let hashedToken = crypto.createHash("sha256").update("verificationToken").digest('hex')

    const user = await User.findOne({
        emailVerificationToken: hashedToken,
        emailVerificationExpiry: { $gt: Date.now()}
    })

    if (!user) {
        throw new ApiError(400, "Token is in invalid")
    }

    user.emailVerificationToken = undefined
    user.emailVerificationExpiry = undefined

    user.isEmailVerified =true
    await user.save({ validateBeforeSave: false });

    return res.status(200).json(new ApiResponse(200, {isEmailVerified}, "email is successfully verified"))
});

const resendEmailVerification = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user?._id)

    if (!user) {
        throw new ApiError(404, "User does not exist")
    }

    if (user.isEmailVerified) {
        throw new ApiError(409, "email is already verfied")
    }

    const {unHashedToken, hashedToken, tokenExpiry} = user.generateTemporaryToken();

    user.emailVerificationToken = hashedToken
    user.emailVerificationExpiry = tokenExpiry

    await user.save({validateBeforeSave: false})

    await sendEmail({
        email: user?.email,
        subject: "Please verify your email",
        mailgenContent: emailVerificationMailgenContent(
            user.username,
            `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`,
        )
    })

    return res.status(200).json (new ApiResponse(200, {}, "Mail is sent to your email id"))
})

const refreshAccesstoken = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken

    if (!incomingRefreshToken) {
        throw new ApiError(401, "Unauthorized access")
    }

    try {
        const decodetoken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET)

        const user = await User.findById(decodetoken?._id);

        if (!user) {
        throw new ApiError(401, "invalid refresh Token")
        }

        if (incomingRefreshToken !== user?.refreshToken) {
            throw new ApiError(401, "Invalid refresh token");
        }

        const options = {
            httpOnly: true,
            secure: true
        }

        const { accessToken, refreshToken: newRefreshToken} = await generateAccessAndRefreshTokens(user._id)

        user.refreshtoken = newRefreshToken;
        await user.save()

        return res.status(200).cookie("accessToken", accessToken, options).cookie("refreshToken", newRefreshToken, options).json(new ApiResponse(200, {accessToken, refreshToken: newRefreshToken}, "Access token refreshed"))
    } catch (error) {
        throw new ApiError(401, "Invalid refresh token")
    }
})

const forgotPasswordRequest = asyncHandler(async (req, res) => {
    const {email} = req.body

    const user = await User.findOne({email})

    if (!user) {
        throw new ApiError(404, "User does not exists", [])
    }

    const {unHashedToken, hashedToken, tokenExpiry} = user.generateTemporaryToken();

    user.forgotPasswordToken = hashedToken
    user.forgotPasswordExpiry = tokenExpiry

    await sendEmail({
        email: user?.email,
        subject: "Password reset request",
        mailgenContent: forgotPasswordMailgenContent(
            user.username,
            `${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unHashedToken}`,
        ),
    })

    return res.status(200).json(new ApiResponse(200, {}, "Password reset link sent to your email")) 
})

const resetPassword = asynchandler(async (req, res) => {
    const {resetToken} = req.params
    const {newPassword} = req.body

    let hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex")

    await User.findOne({
        forgotPasswordToken: hashedToken,
        forgotPasswordExpiry: {$gt: Date.now()}
    })

    if (!user) {
        throw new ApiError(400, "Token is invalid or expired")
    }

    user.forgotPasswordToken = undefined
    user.forgotPasswordExpiry = undefined

    user.password = newPassword

    user.save({validateBeforeSave: false})

    return res.status(200).json(new ApiResponse(200, {}, "Password reset successfully"))

})

const changePassword = asyncHandler(async (req, res) => {
    const {oldPassword, newPassword} = req.body

    const user = await User.findById(req.user._id)

    const isPasswordValid = await user.isPasswordCorrect(oldPassword)

    if (!isPasswordValid) {
        throw new ApiError(400, "Old password is incorrect")
    }

    user.password = newPassword
    await user.save({validateBeforeSave: false})

    return res.status(200).json(new ApiResponse(200, {}, "Password changed successfully"))
})
export { registerUser, login, logoutUser, getCurrentUser, verifyUser, resendEmailVerification, refreshAccesstoken, forgotPasswordRequest, resetPassword, changePassword };