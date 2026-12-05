import { Router } from "express";
import { 
    getProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject,
    addProjectMember,
    listProjectMembers,
    deleteProjectMember,
    updateProjectMemberRole } from "../controllers/project.controllers.js";
import { validate } from "../middlewares/validator.middleware.js";
import { projectValidator, addProjectMemberValidator} from "../validators/index.js";
import { verifyJWT, validateProjectPermission} from "../middlewares/auth.middleware.js";

const router = Router();
router.use(verifyJWT);

router.route("/")
    .get(getProjects)
    .post(projectValidator(), validate, createProject);

router.route("/:projectId")
    .get(getProjectById)
    .put(validateProjectPermission([UserRoleEnum.ADMIN]), 
    projectValidator(),
    validate,
    updateProject
)
    .delete(validateProjectPermission([UserRoleEnum.ADMIN]), deleteProject);

router.route("/:projectId/members")
    .get(listProjectMembers)
    .post(validateProjectPermission([UserRoleEnum.ADMIN]),addProjectMemberValidator(), validate, addProjectMember)

router.route("/:projectId/members/:userId")
    .get(listProjectMembers)
    .put(validateProjectPermission([UserRoleEnum.ADMIN]), updateProjectMemberRole)
    .delete(validateProjectPermission([UserRoleEnum.ADMIN]), deleteProjectMember)

export default router;

