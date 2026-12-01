const express = require("express");
const { validatePersonInput, findCrossings } = require("../services/matchEngine");

const router = express.Router();

// In-memory store for registered people (resets when server restarts)
const peopleStore = new Map();
let nextId = 1;

/**
 * POST /api/people
 * Register a person and their list of places with year ranges.
 */
router.post("/people", (req, res) => {
  const validation = validatePersonInput(req.body);

  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  const id = String(nextId);
  nextId += 1;

  peopleStore.set(id, {
    id,
    ...validation.data
  });

  return res.status(201).json({ id });
});

/**
 * GET /api/matches/:idA/:idB
 * Compare two registered people and return chronological city/year crossings.
 */
router.get("/matches/:idA/:idB", (req, res) => {
  const { idA, idB } = req.params;

  const personA = peopleStore.get(idA);
  const personB = peopleStore.get(idB);

  if (!personA || !personB) {
    const missing = [];
    if (!personA) missing.push(idA);
    if (!personB) missing.push(idB);

    return res.status(404).json({
      error: `Person not found for ID(s): ${missing.join(", ")}`
    });
  }

  if (idA === idB) {
    return res.status(400).json({
      error: "Cannot compare a person with themselves; idA and idB must be different."
    });
  }

  const matches = findCrossings(personA, personB);
  return res.status(200).json({ matches });
});

module.exports = router;
