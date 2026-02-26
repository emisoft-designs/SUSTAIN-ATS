import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database(path.join(__dirname, "../sustain.db"));
db.pragma("journal_mode = WAL");

// Initialize tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL, -- admin, recruiter, candidate, interviewer, board
    avatar TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    department TEXT,
    location TEXT,
    type TEXT, -- full-time, part-time, contract
    status TEXT DEFAULT 'active', -- active, paused, closed, draft
    salary TEXT,
    description TEXT,
    requirements TEXT,
    posted_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(posted_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS candidates (
    id TEXT PRIMARY KEY,
    user_id TEXT UNIQUE,
    phone TEXT,
    location TEXT,
    experience INTEGER,
    skills TEXT, -- JSON array
    resume_url TEXT,
    linkedin_url TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    job_id TEXT,
    candidate_id TEXT,
    status TEXT DEFAULT 'applied', -- applied, screening, interview, offer, hired, rejected
    stage TEXT DEFAULT 'Application Submitted',
    score INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(job_id) REFERENCES jobs(id),
    FOREIGN KEY(candidate_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS interviews (
    id TEXT PRIMARY KEY,
    application_id TEXT,
    interviewer_id TEXT,
    date DATETIME,
    type TEXT, -- phone, video, in-person, ai
    status TEXT DEFAULT 'scheduled', -- scheduled, completed, cancelled
    meeting_link TEXT,
    notes TEXT,
    feedback TEXT,
    score INTEGER,
    FOREIGN KEY(application_id) REFERENCES applications(id),
    FOREIGN KEY(interviewer_id) REFERENCES users(id)
  );
`);

export default db;
