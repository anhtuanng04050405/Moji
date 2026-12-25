import express from "express";
import {
  authMe,
  searchUserByUsername,
  updateProfile,
} from "../controllers/userController.js";

const router = express.Router();

router.get("/me", authMe);
router.patch("/me", updateProfile);
router.get("/search", searchUserByUsername);

export default router;
