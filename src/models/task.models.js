import mongoose, {Schema} from "mongoose";
import { AvailableTaskStatuses, TaskStatusEnum } from "../utils/constants.js";

const taskSchema = new Schema({
    title: {
        type: string,
        required: true,
        trim: true,
        index: true
    },
    description: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        trim:true,
        enum: AvailableTaskStatuses,
        default: TaskStatusEnum.TODO
    },
    projectId: {
        type: Schema.Types.ObjectId,
        ref: "Project",
        required: true
    },
    assignedTo: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    attachment: {
        type: [{
            url: {
                type: String,
                mimetype: String,
                size: Number
            }
        }],
        default: []
    }
}, {timestamps: true})

const Task = mongooose.model("Task", taskSchema);

export default Task;