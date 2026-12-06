import {User} from "../models/user.models.js";
import { Project } from "../models/project.models.js";
import {Task} from "../models/task.models.js";
import {SubTask} from "../models/subtask.model.js";
import { ApiResponse } from "../utils/api_response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import mongoose from "mongoose";
import { pipeline } from "nodemailer/lib/xoauth2/index.js";

const getTasks = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);

    if (!project) {
        throw new ApiError(403, "Project Not found")
    }

    const tasks = await Task.find({
        project: new mongoose.Types.ObjectId(projectId)
    }).populate("assignedTo", "avtar username fullName")

    res.status(200).json(new ApiResponse("Tasks fetched successfully", tasks));
});

const createTask = asyncHandler(async (req, res) => {
    const { title, description, assignedTo, status} = req.body;
    const { projectId } = req.params;

    const project = await Project.findById(projectId);

    if (!project) {
        throw new ApiError(404, "Project not found");
    };

    const files = req.files || [];

    const attachment = files.map((file) => {
        return {
            url: `${process.env.SERVER_URL}/images/${file.originalname}`,
            mimetype: file.mimetype,
            size: file.size
        }
    })

    const task = await Task.create({
        title,
        description,
        assignedTo: assignedTo ? new mongoose.Types.ObjectId(assignedTo) : undefined,
        status,
        assignedBy: new mongoose.Types.ObjectId(req.user._id),
        attachment
    })
    res.status(201).json(201, "Task is created successfully");
});

const getTaskById = asyncHandler(async (req, res) => {
    const { taskId } = req.params;

    const task = await Task.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(taskId)
            }
        },
        {
            $lookup: {
                from: "users",
                localField: "assignedTo",
                foreignField: "_id",
                as: "assignedTo",
                pipeline: [
                    {
                        id: 1,
                        username: 1,
                        fullname: 1,
                        avatar: 1
                    }
                ]
            }
        },
        {
            $lookup: {
                from: "subtasks",
                localField: "_id",
                foreignField: "tasks",
                as: "subtasks",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "createdBy",
                            foreignField: "_id",
                            as: "createdBy",
                            pipeline: [
                                {
                                    $project: {
                                        _id: 1,
                                        username: 1,
                                        fullname: 1,
                                        avatar: 1
                                    }
                                }
                            ]
                        }
                    },
                    {
                        $addFields: {
                            createdBy: {
                                $arrayElemAt: ["$createdBy", 0]
                            }
                        }
                    }
                ]
            }
        },
        {
            $addFields: {
                assignedTo: {
                    $arrayElemAt: ["$assignedTo", 0]
                }
            }
        }
    ])

    if (!task || task.length === 0) {
        throw new ApiError(403, "Task is not found")
    }
    res.status(203).json(203, "Task fetched successfully");
});

const updateTask = asyncHandler(async (req, res) => {

});

const deletetask = asyncHandler(async (req, res) => {

});

const addSubTask = asyncHandler(async (req, res) => {

});

const updateSubtask = asyncHandler(async (req, res) => {

});

const deleteSubTask = asyncHandler(async (req, res) => {

});

export {
    getTasks,
    createTask,
    getTaskById,
    updateTask,
    deletetask,
    addSubTask,
    updateSubtask,
    deleteSubTask
};