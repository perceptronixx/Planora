import { validationResult } from "express-validator";
import { ApiError } from "../utils/api-error.js";

export const validate = (req,res, next) => {
    const errors = validationResult(req) 
    if (errors.isEmpty()) {
         return next()
    }
    const extractErrors = []
    error.array().map((err) => extractErrors.push(
        {
            [err.path]: err.msg
        }
    ));
    throw new ApiError(422,"received data is not valid", extractErrors) 
}