import {User} from "../models/user.models.js";
import { ApiResponse } from "../utils/api_response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { emailVerificationMailgenContent, sendEmail } from "../utils/mail.js";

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

export { registerUser, login, logoutUser };