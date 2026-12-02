import mongoose, {Schema} from "mongoose";


const subTaskSchema = new Schema({
    title: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String,
        trim: true
    },
    taskId: {
        type: Schema.Types.ObjectId,
        ref: "Task",
        required: true
    },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    assignedTo: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    status: {
        type: Boolean,
        default: false
    }
}, {timestamps: true});

const SubTask = mongoose.model("SubTask", subTaskSchema);

export default SubTask;