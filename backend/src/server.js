const express = require("express");
const cors = require("cors");
const peopleRoutes = require("./routes/people");

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Enable CORS for frontend requests and parse incoming JSON payloads
app.use(cors());
app.use(express.json());

// Root health check endpoint
app.get("/", (req, res) => {
  res.status(200).json({
    message: "Paths Crossed backend is running"
  });
});

// Mount API routes
app.use("/api", peopleRoutes);

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({ error: "Endpoint not found." });
});

// Global error handler (including malformed JSON bodies)
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Invalid JSON payload." });
  }

  console.error("Unhandled server error:", err);
  return res.status(500).json({ error: "Internal server error." });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Paths Crossed backend listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
