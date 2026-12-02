import mongoose, {Schema} from "mongoose";
import { AvailableUserRole, UserRoleEnum } from "../utils/constants.js";

const projectMembersSchema = new Schema({
    projectId: {
        type: Schema.Types.ObjectId,
        ref: "Project",
        required: true
    },
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    role: {
        type: String,
        trim: true,
        enum: AvailableUserRole,
        default: UserRoleEnum.MEMBER
    }
}, {timestamps: true})

const ProjectMembers = mongoose.model("ProjectMembers", projectMembersSchema);

export default ProjectMembers;