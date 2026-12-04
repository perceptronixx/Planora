import { User } from "../models/user.models.js";
import ProjectMembers from "../models/projectmembers.models.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import jwt from "jsonwebtoken";

export const verifyJWT = asyncHandler(async(req, res, next) => {
    const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ", "")

    if(!token) {
        throw new ApiError(401, "Unauthorised request")
    }

    try {
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
        const user = await User.findById(decodedToken?._id).select("-password -refreshToken -emailVerificationToken -emailVerficationExpiry");

        if(!user) {
            throw new ApiError( 401, "Invalid access token",)
        }

        req.user  = user
        next()
    } catch (error) {
        throw new ApiError("Invalid access token", error)
    }
});

export const validateProjectPermission = (roles = []) =>
    asyncHandler(async (req, res, next) => {
        console.log("middleware hit, params:", req.params);
        const { projectId } = req.params;

        if (!projectId) {
            throw new ApiError(400, "Project ID is required");
        }

        const project = await ProjectMembers.findOne({
            projectId,
            userId: req.user._id,
        });

        if (!project) {
            throw new ApiError(403, "You are not a member of this project");
        }

        const givenRole = project?.role;

        req.user.role = givenRole;

        if (!roles.includes(givenRole)) {
            throw new ApiError(403, "You do not have permission to perform this action");
        }

        next();
    });