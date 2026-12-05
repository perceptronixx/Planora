import {User} from "../models/user.models.js";
import {Project} from "../models/project.model.js";
import {ProjectMembers} from "../models/projectmembers.models.js";
import { ApiResponse } from "../utils/api_response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";

const getProjects = asyncHandler(async (req, res) => {
    const projects = await Project.aggregate([
        {
            $match: {
                user: new mongoose.Types.ObjectId(req.user._id)
            },
        },
        {
            $lookup: {
                from: "projects",
                localfield: "projects",
                foreignField: "_id",
                as: "projects",
                pipeline: [
                    {
                        $lookup: {
                            from: "projectmembers",
                            localField: "_id",
                            foreignField: "projectId",
                            as: "members"
                        }
                    },
                    {
                        $addFields: {
                            members : {
                                $size: "$projectmembers"
                            }
                        }
                    }
                ]
            }
        },
        {
            $unwind: "$projects"
        },
        {
            $projects: {
                project: {
                _id: 1,
                name: 1,
                members: 1,
                role: 1,
                createdBy: 1,
                createdAt: 1,
                },
                role: 1,
                _id: 0
            },
        }
    ])
    return res.status(200).json(new ApiResponse(200, projects, "Projects fetched successfully"))
});


const getProjectById = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const project = await Project.findById(projectId)

    if (!project) {
        throw new ApiError(404, "Project not found")
    }

    return res.status(200).json(new ApiResponse(200, project, "Project fetched successfully"))
})

const createProject = asyncHandler(async (req, res) => {
    const {name, description} = req.body;

    const project = await Project.create({
        name,
        description,
        createdBy: new mongoose.Types.ObjectId(req.user._id)
    })

    await ProjectMembers.create({
        projectId: new mongoose.Types.ObjectId(project._id),
        userId: new mongoose.Types.ObjectId(req.user._id),
        role: UserRoleEnum.ADMIN
    })

    return res.status(201).json(new ApiResponse(201, project, "Project created Successfully"))
})

const updateProject  = asyncHandler(async (req, res) => {
    const {projectId} = req.params;
    const {name, description} = req.body;

    const project = await Project.findByIdAndUpdate(
        projectId, {
            name,
            description
        },
        {new: true}
    )

    if (!project) {
        throw new ApiError(404, "Project not found")
    }

    return res.status(200).json(new ApiResponse(200, project, "Project updated successfully"))
})

const deleteProject = asyncHandler(async (req, res) => {
    const {projectId} = req.params;

    const project = await Project.findByIdAndDelete(
        projectId,
        {deleted: true}
    )

    if (!project) {
        throw new ApiError(404, "Project not found")
    }

    return res.status(200).json(new ApiResponse(200, {}, "Project deleted successfully"))
})

const addProjectMember = asyncHandler(async (req, res) => {
    const {projectId} = req.params;
    const { email, role } = req.body;

    const member = await User.findOne({email})

    if (!member) {
        throw new ApiError(404, "User not found")
    }

    await ProjectMembers.findOneAndUpdate(
        {
            user: new mongoose.Types.ObjectId(member.id),
            project: new mongoose.Types.ObjectId(projectId)
        },
        {
            user: new mongoose.Types.ObjectId(member.id),
            project: new mongoose.Types.ObjectId(projectId),
            role: role
        },
        {
            new: true,
            upsert: true
        }
    )

    return res.status(200).json(new ApiResponse(200, member, "Project member added successfully."))
})

const listProjectMembers = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const project = await Project.findById(projectId)

    const members = await ProjectMembers.aggregate([
        {
            $match: {
                projectId: new mongoose.Types.ObjectId(projectId)
            }
        },
        {
            $lookup: {
                from: "users",
                localfield: "user",
                foreignField: "_id",
                as: "user",
                pipeline: [
                    {
                        $project: {
                            _id: 1,
                            username: 1,
                            email: 1,
                            role: 1
                        }
                    }
                ]
            }
        },
        {
            $addFields: {
                user: {
                    $arrayElemAt: ["$user", 0]
                }
            }
        },
        {
            $project: {
                project: 1,
                role: 1,
                user: 1,
                updatedAt: 1,
                createdAt: 1,
                _id: 0
            }
        }
    ])
    return res.status(200).json(new ApiResponse(200, members, "Project members fetched successfully"))
})

const deleteProjectMember = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const { userId } = req.body;

    if (!userId) {
        throw new ApiError(400, "User ID is required, please provide a valid user ID")
    }

    const deletedMember = await ProjectMembers.findByIdAndDelete(
        prjectMembers._id
    )

    if (!deletedMember) {
        throw new ApiError(404, "Project member not found, please check the user ID and project ID")
    }
    return res.status(200).json(new ApiResponse(200, deletedMember, "Project member deleted successfully."))
})

const updateProjectMemberRole = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const { userId, newRole } = req.body;

    if (!AvailableUserRole.includes(newRole)) {
        throw new ApiError(400, "Invalid role")
    }

    const projectMember = await ProjectMembers.findOne({
        user: new mongoose.Types.ObjectId(userId),
        project: new mongoose.Types.ObjectId(projectId)
    })

    if (!projectMember) {
        throw new ApiError(404, "Project member not found, please check the user ID and project ID")
    }

    projectMember = await ProjectMembers.findByIdAndUpdate(
        projectMember._id,
        {
            role: newRole
        },
        {
            new: true
        }
    )

    if (!projectMember) {
        throw new ApiError(404, "Project member not found, please check the user ID and project ID")
    }

    return res.status(200).json(new ApiResponse(200, projectMember, "Project member role updated successfully"))
})

export {
    getProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject,
    addProjectMember,
    listProjectMembers,
    deleteProjectMember,
    updateProjectMemberRole
}