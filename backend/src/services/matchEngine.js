const VALID_CATEGORIES = new Set(["Lived", "Studied", "Visited"]);
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

/**
 * Normalize a city name for case- and whitespace-insensitive comparison.
 * Collapses repeated internal whitespace and trims leading/trailing spaces.
 */
function normalizeCity(city) {
  return city.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Format a city name for clean display output.
 */
function formatCity(city) {
  return city.trim().replace(/\s+/g, " ");
}

/**
 * Validate a person payload before registration.
 * Returns { valid: true, data } or { valid: false, error }.
 */
function validatePersonInput(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const { name, places } = payload;

  if (typeof name !== "string" || name.trim().length === 0) {
    return { valid: false, error: "Name must be a non-empty string." };
  }

  if (!Array.isArray(places) || places.length === 0) {
    return { valid: false, error: "Places must be a non-empty array." };
  }

  const sanitizedPlaces = [];

  for (let i = 0; i < places.length; i += 1) {
    const place = places[i];
    if (!place || typeof place !== "object" || Array.isArray(place)) {
      return { valid: false, error: `Place at index ${i} must be an object.` };
    }

    const { city, category, startYear, endYear } = place;

    if (typeof city !== "string" || city.trim().length === 0) {
      return { valid: false, error: `Place at index ${i} must have a non-empty city name.` };
    }

    if (typeof category !== "string" || !VALID_CATEGORIES.has(category)) {
      return {
        valid: false,
        error: `Place at index ${i} must have category 'Lived', 'Studied', or 'Visited'.`
      };
    }

    if (!Number.isInteger(startYear) || !Number.isInteger(endYear)) {
      return {
        valid: false,
        error: `Place at index ${i} must have integer startYear and endYear values.`
      };
    }

    if (startYear < MIN_YEAR || startYear > MAX_YEAR || endYear < MIN_YEAR || endYear > MAX_YEAR) {
      return {
        valid: false,
        error: `Place at index ${i} must have startYear and endYear between ${MIN_YEAR} and ${MAX_YEAR}.`
      };
    }

    if (endYear < startYear) {
      return {
        valid: false,
        error: `Place at index ${i} has endYear (${endYear}) earlier than startYear (${startYear}).`
      };
    }

    sanitizedPlaces.push({
      city: formatCity(city),
      normalizedCity: normalizeCity(city),
      category,
      startYear,
      endYear
    });
  }

  return {
    valid: true,
    data: {
      name: name.trim(),
      places: sanitizedPlaces
    }
  };
}

/**
 * Find all overlapping city-and-year crossings between two registered people,
 * deduplicating identical crossings and sorting chronologically by overlapStart ascending.
 */
function findCrossings(personA, personB) {
  const matches = [];
  const seen = new Set();

  for (const placeA of personA.places) {
    for (const placeB of personB.places) {
      if (placeA.normalizedCity !== placeB.normalizedCity) {
        continue;
      }

      const overlapStart = Math.max(placeA.startYear, placeB.startYear);
      const overlapEnd = Math.min(placeA.endYear, placeB.endYear);

      if (overlapStart <= overlapEnd) {
        const key = `${placeA.normalizedCity}|${overlapStart}|${overlapEnd}|${placeA.category}|${placeB.category}`;
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);

        matches.push({
          city: placeA.city,
          overlapStart,
          overlapEnd,
          personACategory: placeA.category,
          personBCategory: placeB.category
        });
      }
    }
  }

  matches.sort((a, b) => {
    if (a.overlapStart !== b.overlapStart) {
      return a.overlapStart - b.overlapStart;
    }
    if (a.overlapEnd !== b.overlapEnd) {
      return a.overlapEnd - b.overlapEnd;
    }
    const cityOrder = a.city.localeCompare(b.city);
    if (cityOrder !== 0) {
      return cityOrder;
    }
    const catAOrder = a.personACategory.localeCompare(b.personACategory);
    if (catAOrder !== 0) {
      return catAOrder;
    }
    return a.personBCategory.localeCompare(b.personBCategory);
  });

  return matches;
}

module.exports = {
  VALID_CATEGORIES,
  MIN_YEAR,
  MAX_YEAR,
  normalizeCity,
  formatCity,
  validatePersonInput,
  findCrossings
};
