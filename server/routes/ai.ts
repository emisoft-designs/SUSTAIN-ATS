import express from "express";
import db from "../db.js";
import { authenticateToken, authorizeRoles } from "../middleware/auth.js";
import { generateInterviewQuestions, evaluateInterviewResponse } from "../services/gemini.js";

const router = express.Router();

router.post("/generate-questions", authenticateToken, authorizeRoles("admin", "recruiter", "interviewer"), async (req, res) => {
  const { jobTitle, candidateName } = req.body;
  try {
    const questions = await generateInterviewQuestions(jobTitle, candidateName);
    res.json({ questions });
  } catch (error) {
    res.status(500).json({ message: "Error generating questions" });
  }
});

router.post("/evaluate", authenticateToken, authorizeRoles("admin", "interviewer"), async (req, res) => {
  const { question, responseText } = req.body;
  try {
    const evaluation = await evaluateInterviewResponse(question, responseText);
    res.json({ evaluation });
  } catch (error) {
    res.status(500).json({ message: "Error evaluating response" });
  }
});

export default router;
