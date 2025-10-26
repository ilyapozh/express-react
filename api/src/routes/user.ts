import { Router } from "express";
import { z } from "zod";
import { User } from "../models/User.js";
import { authorize } from "../middlewares/auth.js";

const router = Router();

const UpdateUserSchema = z
  .object({
    name: z.string().min(1).optional(),
    email: z.string().email().optional(),
    avatarUrl: z.string().url().optional(),
  })
  .strict(); // unknown keys → ZodError (422)

type UpdateUser = z.infer<typeof UpdateUserSchema>;

router.put("/users/:id", async (req, res, next) => {
  console.log("Request params", req.params);
  console.log("-------");
  console.log("-------");
  try {
    const payload: UpdateUser = UpdateUserSchema.parse(req.body); // whitelisted
    const user = await User.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    }).lean();

    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (e) {
    next(e);
  }
});

router.delete("/users/:id", authorize(["admin"]), async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id);

    if (!user) return res.status(404).json({ message: "User not found" });

    const deletedUser = await User.deleteOne({ id });

    return res.json(deletedUser);
  } catch (err) {
    next(err); // centralized error handler
  }
});

export default router;
