import express from "express";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import db from "../db.js";
import { authenticateToken, authorizeRoles } from "../middleware/auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const databasePath = path.join(__dirname, "../../database.json");

const router = express.Router();

const getJobsFromJSON = () => {
  try {
    const data = fs.readFileSync(databasePath, "utf8");
    return JSON.parse(data).jobs;
  } catch (error) {
    console.error("Error reading database.json", error);
    return [];
  }
};

router.get("/", async (req, res) => {
  try {
    // For dummy data requirement, we can merge or just use JSON
    const jsonJobs = getJobsFromJSON();
    res.json(jsonJobs);
  } catch (error) {
    res.status(500).json({ message: "Error fetching jobs" });
  }
});

router.post("/", authenticateToken, authorizeRoles("admin", "recruiter"), async (req: any, res) => {
  const { title, department, location, type, salary, description, requirements } = req.body;
  const id = uuidv4();

  try {
    db.prepare(`
      INSERT INTO jobs (id, title, department, location, type, salary, description, requirements, posted_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title, department, location, type, salary, description, requirements, req.user.id);
    
    res.status(201).json({ id, message: "Job created successfully" });
  } catch (error) {
    res.status(500).json({ message: "Error creating job" });
  }
});

export default router;
