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
    const { taskId } = req.params;
    const { title, description, assignedTo, status } = req.body;

    if (!isValidId(taskId)) {
        throw new ApiError(400, "Invalid task id");
    }

    const task = await Task.findById(taskId);
    if (!task) {
        throw new ApiError(404, "Task not found");
    }

    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (status !== undefined) task.status = status;

    if (assignedTo !== undefined) {
        if (assignedTo && !isValidId(assignedTo)) {
            throw new ApiError(400, "Invalid assignedTo user id");
        }
        task.assignedTo = assignedTo
            ? new mongoose.Types.ObjectId(assignedTo)
            : undefined;
    }

    const newAttachments = buildAttachments(req.files);
    if (newAttachments.length > 0) {
        task.attachment = [...(task.attachment || []), ...newAttachments];
    }

    await task.save();

    const updatedTask = await Task.findById(taskId).populate(
        "assignedTo",
        "avatar username fullname"
    );

    return res
        .status(200)
        .json(new ApiResponse(200, updatedTask, "Task updated successfully"));
});

const deletetask = asyncHandler(async (req, res) => {
    const { taskId } = req.params;

    if (!isValidId(taskId)) {
        throw new ApiError(400, "Invalid task id");
    }

    const task = await Task.findByIdAndDelete(taskId);
    if (!task) {
        throw new ApiError(404, "Task not found");
    }

    // Remove all subtasks that belonged to this task
    await SubTask.deleteMany({ task: task._id });

    return res
        .status(200)
        .json(new ApiResponse(200, task, "Task deleted successfully"));
});

const addSubTask = asyncHandler(async (req, res) => {
    const { taskId } = req.params;
    const { title, isCompleted } = req.body;

    if (!isValidId(taskId)) {
        throw new ApiError(400, "Invalid task id");
    }

    const task = await Task.findById(taskId);
    if (!task) {
        throw new ApiError(404, "Task not found");
    }

    const subtask = await SubTask.create({
        title,
        task: new mongoose.Types.ObjectId(taskId),
        isCompleted: isCompleted ?? false,
        createdBy: new mongoose.Types.ObjectId(req.user._id),
    });

    return res
        .status(201)
        .json(new ApiResponse(201, subtask, "Subtask created successfully"));
});

const updateSubtask = asyncHandler(async (req, res) => {
    const { subTaskId } = req.params;
    const { title, isCompleted } = req.body;

    if (!isValidId(subTaskId)) {
        throw new ApiError(400, "Invalid subtask id");
    }

    const subtask = await SubTask.findById(subTaskId);
    if (!subtask) {
        throw new ApiError(404, "Subtask not found");
    }

    if (title !== undefined) subtask.title = title;
    if (isCompleted !== undefined) subtask.isCompleted = isCompleted;

    await subtask.save();

    return res
        .status(200)
        .json(new ApiResponse(200, subtask, "Subtask updated successfully"));
});

const deleteSubTask = asyncHandler(async (req, res) => {
    const { subTaskId } = req.params;

    if (!isValidId(subTaskId)) {
        throw new ApiError(400, "Invalid subtask id");
    }

    const subtask = await SubTask.findByIdAndDelete(subTaskId);
    if (!subtask) {
        throw new ApiError(404, "Subtask not found");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, subtask, "Subtask deleted successfully"));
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