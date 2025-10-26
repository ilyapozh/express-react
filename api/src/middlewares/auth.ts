import type { NextFunction, Request, Response } from "express";
import { User } from "../models/User.js";

export const authorize = (allowedRoles: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const user = await User.findById(id);

      if (!user) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      if (!allowedRoles.includes(user.role)) {
        return res.status(403).json({ message: "Access denied" });
      }
    } catch (err) {
      next(err);
    }

    next(); // User is authorized, proceed to the next middleware or route handler
  };
};
