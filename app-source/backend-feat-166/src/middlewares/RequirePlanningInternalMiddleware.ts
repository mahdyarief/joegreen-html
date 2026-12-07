import { RequestHandler } from "express";
import { accessDenied, unauthorized } from "../helpers/ErrorHelper";
import { isExternalAccount } from "../helpers/AuthContextHelper";

/** Audience enforcement remains active even if deployment RBAC enforcement is disabled. */
export const requirePlanningInternal: RequestHandler = (_req, res, next) => {
    const actor = res.locals.userActive;
    if (!actor) return next(unauthorized());
    if (isExternalAccount(actor)) return next(accessDenied());
    next();
};
