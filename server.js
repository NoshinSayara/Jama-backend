require('dotenv').config();

const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
app.use(cors());
app.use(express.json());

// PostgreSQL connection - Updated for Neon
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? {
    rejectUnauthorized: false
  } : false
});


// Test database connection on startup
pool.query("SELECT NOW()", (err, res) => {
  if (err) {
    console.error("❌ Database connection failed:", err);
  } else {
    console.log("✅ Database connected successfully!");
  }
});

// Root route
app.get("/", async (req, res) => {
  res.send("🚀 Backend running successfully!");
});

// Health check route
app.get("/health", async (req, res) => {
  res.json({ status: "ok", message: "Backend is running!" });
});

// Test DB route
app.get("/api/test-db", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.json(result.rows);
  } catch (err) {
    console.error("DB CONNECTION ERROR:", err);
    res.status(500).send("Database error");
  }
});

// POST - Add new waitlist entry
app.post("/api/waitlist", async (req, res) => {
  console.log("📝 Received waitlist submission:", req.body);
  
  const { name, email, occupation, role } = req.body;

  // Validation
  if (!name || !email || !occupation || !role) {
    console.log("❌ Validation failed - missing fields");
    return res.status(400).json({ 
      error: "Name, email, occupation, and role are required" 
    });
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ 
      error: "Please provide a valid email address" 
    });
  }

  // Validate role
  const validRoles = ['event-planner', 'vendor'];
  if (!validRoles.includes(role)) {
    return res.status(400).json({ 
      error: "Invalid role selected" 
    });
  }

  try {
    const result = await pool.query(
      "INSERT INTO waitlist (name, email, occupation, role) VALUES ($1, $2, $3, $4) RETURNING *",
      [name, email, occupation, role]
    );
    
    res.status(201).json({
      success: true,
      message: "Successfully added to waitlist!",
      data: result.rows[0]
    });
  } catch (err) {
    console.error("Error adding to waitlist:", err);
    
    // Handle duplicate email
    if (err.code === '23505') {
      return res.status(409).json({ 
        error: "This email is already on the waitlist" 
      });
    }
    
    res.status(500).json({ error: "Failed to add to waitlist" });
  }
});

// GET - Get all waitlist entries (for admin dashboard)
app.get("/api/waitlist", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM waitlist ORDER BY created_at DESC"
    );
    res.json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (err) {
    console.error("Error fetching waitlist:", err);
    res.status(500).json({ error: "Failed to fetch waitlist" });
  }
});

// GET - Get single waitlist entry by ID
app.get("/api/waitlist/:id", async (req, res) => {
  const { id } = req.params;
  
  try {
    const result = await pool.query(
      "SELECT * FROM waitlist WHERE id = $1",
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Entry not found" });
    }
    
    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (err) {
    console.error("Error fetching entry:", err);
    res.status(500).json({ error: "Failed to fetch entry" });
  }
});

// DELETE - Remove waitlist entry (optional)
app.delete("/api/waitlist/:id", async (req, res) => {
  const { id } = req.params;
  
  try {
    const result = await pool.query(
      "DELETE FROM waitlist WHERE id = $1 RETURNING *",
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Entry not found" });
    }
    
    res.json({
      success: true,
      message: "Entry deleted successfully",
      data: result.rows[0]
    });
  } catch (err) {
    console.error("Error deleting entry:", err);
    res.status(500).json({ error: "Failed to delete entry" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`📍 http://localhost:${PORT}`);
});
