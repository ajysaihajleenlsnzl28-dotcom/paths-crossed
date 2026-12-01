/* ==========================================================================
   Paths Crossed — Vanilla JavaScript Application
   Handles profile state, backend API integration, results rendering,
   stylized Akai Ito constellation cartography, and falling sakura petals.
   ========================================================================== */

(() => {
  "use strict";

  const API_BASE_URL = "http://localhost:5000/api";
  const REQUEST_TIMEOUT_MS = 3500;
  const MIN_YEAR = 1900;
  const MAX_YEAR = 2100;

  /**
   * Independent state for Person A and Person B.
   */
  const profileState = {
    A: { places: [] },
    B: { places: [] },
  };

  /* ------------------------------------------------------------------------
     DOM References
     ------------------------------------------------------------------------ */
  const elements = {
    heroCta: document.getElementById("hero-cta"),
    loadSampleBtn: document.getElementById("load-sample-btn"),
    discoverBtn: document.getElementById("discover-btn"),
    discoverBtnLabel: document.getElementById("discover-btn-label"),
    discoverFeedback: document.getElementById("discover-feedback"),

    resultsSection: document.getElementById("results"),
    resultsHeader: document.getElementById("results-header"),
    resultsHeading: document.getElementById("results-heading"),
    resultsSummary: document.getElementById("results-summary"),
    resultsCounterPill: document.getElementById("results-counter-pill"),
    resultsEmpty: document.getElementById("results-empty"),
    resultsContent: document.getElementById("results-content"),
    matchesGrid: document.getElementById("matches-grid"),
    crossingsTimeline: document.getElementById("crossings-timeline"),
    constellationMap: document.getElementById("constellation-map"),

    A: {
      nameInput: document.getElementById("name-a"),
      cityInput: document.getElementById("city-a"),
      categorySelect: document.getElementById("category-a"),
      startInput: document.getElementById("start-a"),
      endInput: document.getElementById("end-a"),
      addBtn: document.getElementById("add-place-a"),
      errorEl: document.getElementById("error-a"),
      listEl: document.getElementById("places-list-a"),
      countEl: document.getElementById("count-a"),
    },
    B: {
      nameInput: document.getElementById("name-b"),
      cityInput: document.getElementById("city-b"),
      categorySelect: document.getElementById("category-b"),
      startInput: document.getElementById("start-b"),
      endInput: document.getElementById("end-b"),
      addBtn: document.getElementById("add-place-b"),
      errorEl: document.getElementById("error-b"),
      listEl: document.getElementById("places-list-b"),
      countEl: document.getElementById("count-b"),
    },
  };

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */
  function getCategoryBadgeClass(category) {
    const normalized = String(category || "").trim().toLowerCase();
    if (normalized === "lived") return "category-badge--lived";
    if (normalized === "studied") return "category-badge--studied";
    return "category-badge--visited";
  }

  function formatCategoryLabel(category) {
    const clean = String(category || "Visited").trim();
    if (!clean) return "Visited";
    return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
  }

  function parseYearRangeString(value) {
    if (typeof value !== "string") return { start: null, end: null };
    const matches = value.match(/\b(19\d{2}|20\d{2}|2100)\b/g);
    if (!matches || matches.length === 0) return { start: null, end: null };
    const start = Number(matches[0]);
    const end = matches.length > 1 ? Number(matches[matches.length - 1]) : start;
    return {
      start: Number.isFinite(start) ? start : null,
      end: Number.isFinite(end) ? end : null,
    };
  }

  function formatYearRange(startYear, endYear) {
    if (startYear == null && endYear == null) return "Years shared";
    if (startYear === endYear || endYear == null) return String(startYear);
    if (startYear == null) return String(endYear);
    return `${startYear} – ${endYear}`;
  }

  function formatDuration(startYear, endYear) {
    if (typeof startYear !== "number" || typeof endYear !== "number") return "";
    const years = Math.max(1, endYear - startYear + 1);
    return years === 1 ? "1 year of shared time" : `${years} years of shared time`;
  }

  function setInlineError(personKey, message) {
    elements[personKey].errorEl.textContent = message;
  }

  function clearAllErrors() {
    setInlineError("A", "");
    setInlineError("B", "");
    hideDiscoverFeedback();
  }

  function showDiscoverFeedback(message, type) {
    const el = elements.discoverFeedback;
    el.hidden = false;
    el.textContent = message;
    el.className = `discover-feedback discover-feedback--${type}`;
  }

  function hideDiscoverFeedback() {
    elements.discoverFeedback.hidden = true;
    elements.discoverFeedback.textContent = "";
    elements.discoverFeedback.className = "discover-feedback";
  }

  function setLoadingState(isLoading) {
    elements.discoverBtn.disabled = isLoading;
    elements.discoverBtn.classList.toggle("is-loading", isLoading);
    elements.discoverBtnLabel.textContent = isLoading
      ? "Tracing the Crimson Thread..."
      : "Discover Overlapping Paths";
  }

  /* ------------------------------------------------------------------------
     Profile Place List Management
     ------------------------------------------------------------------------ */
  function hasDraftPlaceInput(personKey) {
    const controls = elements[personKey];
    return Boolean(
      controls.cityInput.value.trim() ||
        controls.startInput.value.trim() ||
        controls.endInput.value.trim()
    );
  }

  function validatePlaceDraft(personKey) {
    const controls = elements[personKey];
    const city = controls.cityInput.value.trim();
    const category = controls.categorySelect.value;
    const startRaw = controls.startInput.value.trim();
    const endRaw = controls.endInput.value.trim();

    if (!city) {
      return { valid: false, message: "Please enter a city or location name.", focus: controls.cityInput };
    }

    if (!startRaw || !endRaw) {
      return {
        valid: false,
        message: "Please enter both a start year and an end year.",
        focus: !startRaw ? controls.startInput : controls.endInput,
      };
    }

    if (!/^\d{4}$/.test(startRaw) || !/^\d{4}$/.test(endRaw)) {
      return {
        valid: false,
        message: "Years must be 4-digit whole numbers (e.g., 2018).",
        focus: !/^\d{4}$/.test(startRaw) ? controls.startInput : controls.endInput,
      };
    }

    const startYear = Number(startRaw);
    const endYear = Number(endRaw);

    if (startYear < MIN_YEAR || startYear > MAX_YEAR || endYear < MIN_YEAR || endYear > MAX_YEAR) {
      return {
        valid: false,
        message: `Please enter years between ${MIN_YEAR} and ${MAX_YEAR}.`,
        focus: startYear < MIN_YEAR || startYear > MAX_YEAR ? controls.startInput : controls.endInput,
      };
    }

    if (endYear < startYear) {
      return {
        valid: false,
        message: "End year cannot be earlier than start year.",
        focus: controls.endInput,
      };
    }

    return {
      valid: true,
      place: {
        id: `${personKey}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        city,
        category,
        startYear,
        endYear,
      },
    };
  }

  function addPlaceToProfile(personKey, options = { focusCity: true }) {
    const result = validatePlaceDraft(personKey);
    if (!result.valid) {
      setInlineError(personKey, result.message);
      if (result.focus) result.focus.focus();
      return false;
    }

    setInlineError(personKey, "");
    profileState[personKey].places.push(result.place);

    const controls = elements[personKey];
    controls.cityInput.value = "";
    controls.startInput.value = "";
    controls.endInput.value = "";
    if (options.focusCity) {
      controls.cityInput.focus();
    }

    renderPlacesList(personKey);
    return true;
  }

  function removePlaceFromProfile(personKey, placeId) {
    profileState[personKey].places = profileState[personKey].places.filter(
      (place) => place.id !== placeId
    );
    setInlineError(personKey, "");
    renderPlacesList(personKey);
  }

  function renderPlacesList(personKey) {
    const { listEl, countEl } = elements[personKey];
    const places = profileState[personKey].places;

    countEl.textContent = places.length === 1 ? "1 place" : `${places.length} places`;
    listEl.replaceChildren();

    if (places.length === 0) {
      const emptyLi = document.createElement("li");
      emptyLi.className = "places-empty";
      emptyLi.textContent = "No places added yet. Add the first city above.";
      listEl.appendChild(emptyLi);
      return;
    }

    places.forEach((place) => {
      const li = document.createElement("li");
      li.className = "place-item";

      const infoDiv = document.createElement("div");
      infoDiv.className = "place-item__info";

      const citySpan = document.createElement("span");
      citySpan.className = "place-item__city";
      citySpan.textContent = place.city;

      const metaDiv = document.createElement("div");
      metaDiv.className = "place-item__meta";

      const badge = document.createElement("span");
      badge.className = `category-badge ${getCategoryBadgeClass(place.category)}`;
      badge.textContent = place.category;

      const yearsSpan = document.createElement("span");
      yearsSpan.textContent = formatYearRange(place.startYear, place.endYear);

      metaDiv.append(badge, yearsSpan);
      infoDiv.append(citySpan, metaDiv);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "place-remove-btn";
      removeBtn.textContent = "Remove";
      removeBtn.setAttribute("aria-label", `Remove ${place.city} from Person ${personKey}`);
      removeBtn.addEventListener("click", () => removePlaceFromProfile(personKey, place.id));

      li.append(infoDiv, removeBtn);
      listEl.appendChild(li);
    });
  }

  /* ------------------------------------------------------------------------
     Validation & Backend API Integration (Fetch API)
     ------------------------------------------------------------------------ */
  function validateProfilesBeforeDiscover() {
    clearAllErrors();
    let isValid = true;
    let firstInvalidField = null;

    ["A", "B"].forEach((key) => {
      // If user typed a place into the draft inputs without clicking "Add Place",
      // auto-commit it when valid or surface the draft validation error.
      if (hasDraftPlaceInput(key)) {
        const added = addPlaceToProfile(key, { focusCity: false });
        if (!added) {
          if (!firstInvalidField) firstInvalidField = elements[key].cityInput;
          isValid = false;
        }
      }

      const name = elements[key].nameInput.value.trim();
      const places = profileState[key].places;

      if (!name) {
        setInlineError(key, `Please enter Person ${key}'s name.`);
        if (!firstInvalidField) firstInvalidField = elements[key].nameInput;
        isValid = false;
      } else if (places.length === 0 && !elements[key].errorEl.textContent) {
        setInlineError(key, `Please add at least one place for ${name}.`);
        if (!firstInvalidField) firstInvalidField = elements[key].cityInput;
        isValid = false;
      }
    });

    if (!isValid && firstInvalidField) {
      firstInvalidField.focus();
      showDiscoverFeedback(
        "Please complete the highlighted fields above before discovering overlapping paths.",
        "error"
      );
    }

    return isValid;
  }

  function buildPersonPayload(personKey) {
    return {
      name: elements[personKey].nameInput.value.trim(),
      places: profileState[personKey].places.map((p) => ({
        city: p.city,
        category: p.category,
        startYear: p.startYear,
        endYear: p.endYear,
      })),
    };
  }

  function extractPersonId(responseData) {
    if (!responseData || typeof responseData !== "object") return null;
    return (
      responseData.id ??
      responseData._id ??
      responseData.personId ??
      responseData.person?.id ??
      responseData.person?._id ??
      responseData.data?.id ??
      responseData.data?._id ??
      null
    );
  }

  async function parseJsonSafely(response) {
    const text = await response.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return { raw: text };
    }
  }

  async function fetchWithTimeout(url, options = {}) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timerId);
    }
  }

  function createBackendUnavailableError(message) {
    const err = new Error(message);
    err.isBackendUnavailable = true;
    return err;
  }

  async function postPersonProfile(payload) {
    let response;
    try {
      response = await fetchWithTimeout(`${API_BASE_URL}/people`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch (networkErr) {
      if (networkErr?.name === "AbortError") {
        throw createBackendUnavailableError(
          `Request timed out while saving ${payload.name} to ${API_BASE_URL}.`
        );
      }
      throw createBackendUnavailableError(
        `Unable to reach the Paths Crossed backend at ${API_BASE_URL}.`
      );
    }

    const data = await parseJsonSafely(response);
    if (!response.ok) {
      const serverMsg =
        data?.message || data?.error || data?.detail || `Server returned HTTP ${response.status}.`;
      throw new Error(`Failed to save profile for ${payload.name}: ${serverMsg}`);
    }

    const id = extractPersonId(data);
    if (id === null || id === undefined || id === "") {
      throw new Error(`Backend saved ${payload.name} but did not return a person ID.`);
    }

    return id;
  }

  async function fetchMatches(idA, idB) {
    let response;
    const url = `${API_BASE_URL}/matches/${encodeURIComponent(idA)}/${encodeURIComponent(idB)}`;
    try {
      response = await fetchWithTimeout(url, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
    } catch (networkErr) {
      if (networkErr?.name === "AbortError") {
        throw createBackendUnavailableError(
          `Timed out waiting for matches from ${API_BASE_URL}.`
        );
      }
      throw createBackendUnavailableError(
        `Unable to fetch matches from ${API_BASE_URL}.`
      );
    }

    const data = await parseJsonSafely(response);
    if (!response.ok) {
      const serverMsg =
        data?.message || data?.error || data?.detail || `Server returned HTTP ${response.status}.`;
      throw new Error(`Could not compute matches: ${serverMsg}`);
    }

    return normalizeMatchesResponse(data);
  }

  /**
   * Computes overlapping cities and year ranges directly in-browser when no
   * backend server is running on port 5000.
   */
  function computeLocalMatches(payloadA, payloadB) {
    const normalizeCity = (city) => String(city || "").trim().toLowerCase().replace(/\s+/g, " ");
    const rawMatches = [];

    payloadA.places.forEach((placeA) => {
      const cityKeyA = normalizeCity(placeA.city);
      if (!cityKeyA) return;

      payloadB.places.forEach((placeB) => {
        if (cityKeyA !== normalizeCity(placeB.city)) return;

        const overlapStart = Math.max(placeA.startYear, placeB.startYear);
        const overlapEnd = Math.min(placeA.endYear, placeB.endYear);
        if (overlapStart <= overlapEnd) {
          rawMatches.push({
            city: placeA.city.trim(),
            overlapStart,
            overlapEnd,
            personACategory: placeA.category,
            personBCategory: placeB.category,
          });
        }
      });
    });

    return normalizeMatchesResponse({ matches: rawMatches });
  }

  /**
   * Normalizes backend match responses into a consistent chronological array
   * without inventing or hardcoding any match data.
   */
  function normalizeMatchesResponse(data) {
    let rawList = [];
    if (Array.isArray(data)) {
      rawList = data;
    } else if (Array.isArray(data?.matches)) {
      rawList = data.matches;
    } else if (Array.isArray(data?.crossings)) {
      rawList = data.crossings;
    } else if (Array.isArray(data?.overlaps)) {
      rawList = data.overlaps;
    } else if (Array.isArray(data?.results)) {
      rawList = data.results;
    } else if (Array.isArray(data?.data)) {
      rawList = data.data;
    } else if (Array.isArray(data?.data?.matches)) {
      rawList = data.data.matches;
    } else if (Array.isArray(data?.data?.crossings)) {
      rawList = data.data.crossings;
    } else if (Array.isArray(data?.data?.overlaps)) {
      rawList = data.data.overlaps;
    }

    const normalized = rawList.map((item, idx) => {
      const city = item.city || item.location || item.place || item.name || "Unknown City";

      let startRaw =
        item.overlapStart ??
        item.startYear ??
        item.start_year ??
        item.from ??
        item.years?.start ??
        item.overlap?.start ??
        null;

      let endRaw =
        item.overlapEnd ??
        item.endYear ??
        item.end_year ??
        item.to ??
        item.years?.end ??
        item.overlap?.end ??
        null;

      if (startRaw == null && Array.isArray(item.overlapYears) && item.overlapYears.length > 0) {
        const numericYears = item.overlapYears.map(Number).filter(Number.isFinite);
        if (numericYears.length > 0) {
          startRaw = Math.min(...numericYears);
          endRaw = Math.max(...numericYears);
        }
      }

      const rangeTextCandidate =
        typeof item.yearRange === "string"
          ? item.yearRange
          : typeof item.overlapYears === "string"
            ? item.overlapYears
            : typeof item.overlapPeriod === "string"
              ? item.overlapPeriod
              : typeof item.years === "string"
                ? item.years
                : null;

      if ((startRaw == null || endRaw == null) && rangeTextCandidate) {
        const parsed = parseYearRangeString(rangeTextCandidate);
        if (startRaw == null) startRaw = parsed.start;
        if (endRaw == null) endRaw = parsed.end;
      }

      const startYear = startRaw !== null ? Number(startRaw) : null;
      const endYear = endRaw !== null ? Number(endRaw) : null;
      const safeStart = Number.isFinite(startYear) ? startYear : null;
      const safeEnd = Number.isFinite(endYear) ? endYear : null;

      const categoryA = formatCategoryLabel(
        item.personACategory ??
          item.categoryA ??
          item.aCategory ??
          item.person1Category ??
          item.personA?.category ??
          item.placeA?.category ??
          item.categories?.personA ??
          item.categories?.A ??
          item.categories?.[0] ??
          "Visited"
      );

      const categoryB = formatCategoryLabel(
        item.personBCategory ??
          item.categoryB ??
          item.bCategory ??
          item.person2Category ??
          item.personB?.category ??
          item.placeB?.category ??
          item.categories?.personB ??
          item.categories?.B ??
          item.categories?.[1] ??
          "Visited"
      );

      return {
        index: idx,
        city: String(city),
        startYear: safeStart,
        endYear: safeEnd,
        yearRangeLabel:
          safeStart !== null || safeEnd !== null
            ? formatYearRange(safeStart, safeEnd)
            : rangeTextCandidate || "Years shared",
        categoryA,
        categoryB,
      };
    });

    normalized.sort((a, b) => {
      const startA = a.startYear ?? Number.MAX_SAFE_INTEGER;
      const startB = b.startYear ?? Number.MAX_SAFE_INTEGER;
      if (startA !== startB) return startA - startB;
      const endA = a.endYear ?? Number.MAX_SAFE_INTEGER;
      const endB = b.endYear ?? Number.MAX_SAFE_INTEGER;
      return endA - endB;
    });

    return normalized;
  }

  async function handleDiscoverClick() {
    if (!validateProfilesBeforeDiscover()) return;

    const payloadA = buildPersonPayload("A");
    const payloadB = buildPersonPayload("B");

    setLoadingState(true);
    elements.resultsSection.hidden = true;
    showDiscoverFeedback(
      `Saving journeys for ${payloadA.name} and ${payloadB.name} and searching for overlapping paths...`,
      "loading"
    );

    try {
      const idA = await postPersonProfile(payloadA);
      const idB = await postPersonProfile(payloadB);
      const matches = await fetchMatches(idA, idB);

      hideDiscoverFeedback();
      renderResults(matches, payloadA.name, payloadB.name);
      elements.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      if (error?.isBackendUnavailable) {
        const localMatches = computeLocalMatches(payloadA, payloadB);
        showDiscoverFeedback(
          "Backend server not detected on port 5000 — displaying crossings and map computed directly in your browser.",
          "loading"
        );
        renderResults(localMatches, payloadA.name, payloadB.name);
        elements.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        elements.resultsSection.hidden = true;
        showDiscoverFeedback(
          error?.message || "An unexpected error occurred while connecting to the server.",
          "error"
        );
      }
    } finally {
      setLoadingState(false);
    }
  }

  /* ------------------------------------------------------------------------
     4. Results Rendering (Cards, Chronological Timeline, Empty State)
     ------------------------------------------------------------------------ */
  function renderResults(matches, nameA, nameB) {
    elements.resultsSection.hidden = false;

    const count = matches.length;
    elements.resultsCounterPill.textContent =
      count === 1 ? "1 crossing discovered" : `${count} crossings discovered`;

    if (count === 0) {
      elements.resultsHeading.textContent = "No crossings found yet";
      elements.resultsSummary.textContent = `We compared ${nameA}'s and ${nameB}'s recorded journeys, and their paths have not overlapped in the same city and years yet.`;
      elements.resultsEmpty.hidden = false;
      elements.resultsContent.hidden = true;
      elements.matchesGrid.replaceChildren();
      elements.crossingsTimeline.replaceChildren();
      elements.constellationMap.replaceChildren();
      return;
    }

    elements.resultsHeading.textContent = "Your paths crossed!";
    elements.resultsSummary.textContent = `${nameA} and ${nameB} shared ${
      count === 1 ? "1 chapter" : `${count} chapters`
    } across time and place.`;
    elements.resultsEmpty.hidden = true;
    elements.resultsContent.hidden = false;

    renderMatchCards(matches, nameA, nameB);
    renderTimeline(matches, nameA, nameB);
    renderConstellationMap(matches, nameA, nameB);
  }

  function highlightMatchIndex(activeIdx) {
    const matchTargets = document.querySelectorAll("[data-match-idx]");
    matchTargets.forEach((el) => {
      const isMatch = activeIdx !== null && Number(el.getAttribute("data-match-idx")) === activeIdx;
      el.classList.toggle("is-highlighted", isMatch);
    });
  }

  function renderMatchCards(matches, nameA, nameB) {
    elements.matchesGrid.replaceChildren();

    matches.forEach((match, idx) => {
      const card = document.createElement("article");
      card.className = "lacquer-card match-card";
      card.setAttribute("data-match-idx", String(idx));
      card.tabIndex = 0;

      const top = document.createElement("div");
      top.className = "match-card__top";

      const city = document.createElement("h4");
      city.className = "match-card__city";
      city.textContent = match.city;

      const years = document.createElement("span");
      years.className = "match-card__years";
      years.textContent = match.yearRangeLabel;

      top.append(city, years);

      const duration = document.createElement("p");
      duration.className = "match-card__duration";
      duration.textContent =
        formatDuration(match.startYear, match.endYear) || "Shared window of time";

      const peopleWrap = document.createElement("div");
      peopleWrap.className = "match-card__people";

      peopleWrap.append(
        createMatchPersonRow(nameA, match.categoryA),
        createMatchPersonRow(nameB, match.categoryB)
      );

      card.append(top, duration, peopleWrap);

      card.addEventListener("mouseenter", () => highlightMatchIndex(idx));
      card.addEventListener("mouseleave", () => highlightMatchIndex(null));
      card.addEventListener("focus", () => highlightMatchIndex(idx));
      card.addEventListener("blur", () => highlightMatchIndex(null));

      elements.matchesGrid.appendChild(card);
    });
  }

  function createMatchPersonRow(personName, category) {
    const row = document.createElement("div");
    row.className = "match-person-row";

    const nameSpan = document.createElement("span");
    nameSpan.className = "match-person-row__name";
    nameSpan.textContent = personName;

    const badge = document.createElement("span");
    badge.className = `category-badge ${getCategoryBadgeClass(category)}`;
    badge.textContent = category;

    row.append(nameSpan, badge);
    return row;
  }

  function renderTimeline(matches, nameA, nameB) {
    elements.crossingsTimeline.replaceChildren();

    matches.forEach((match, idx) => {
      const li = document.createElement("li");
      li.className = "timeline-item";
      li.setAttribute("data-match-idx", String(idx));

      const node = document.createElement("span");
      node.className = "timeline-item__node";
      node.setAttribute("aria-hidden", "true");

      const card = document.createElement("div");
      card.className = "lacquer-card timeline-item__card";

      const yearLabel = document.createElement("div");
      yearLabel.className = "timeline-item__year";
      yearLabel.textContent = `Crossing ${idx + 1} · ${match.yearRangeLabel}`;

      const cityTitle = document.createElement("h4");
      cityTitle.className = "timeline-item__city";
      cityTitle.textContent = match.city;

      const badgesRow = document.createElement("div");
      badgesRow.className = "timeline-item__badges";
      const badgeA = document.createElement("span");
      badgeA.className = `category-badge ${getCategoryBadgeClass(match.categoryA)}`;
      badgeA.textContent = `${nameA}: ${match.categoryA}`;
      const badgeB = document.createElement("span");
      badgeB.className = `category-badge ${getCategoryBadgeClass(match.categoryB)}`;
      badgeB.textContent = `${nameB}: ${match.categoryB}`;
      badgesRow.append(badgeA, badgeB);

      const desc = document.createElement("p");
      desc.className = "timeline-item__desc";
      const durationText = formatDuration(match.startYear, match.endYear);
      desc.textContent = durationText
        ? `${nameA} (${match.categoryA}) and ${nameB} (${match.categoryB}) crossed paths in ${match.city} — ${durationText}.`
        : `${nameA} (${match.categoryA}) and ${nameB} (${match.categoryB}) crossed paths in ${match.city} during ${match.yearRangeLabel}.`;

      card.append(yearLabel, cityTitle, badgesRow, desc);
      li.append(node, card);

      li.addEventListener("mouseenter", () => highlightMatchIndex(idx));
      li.addEventListener("mouseleave", () => highlightMatchIndex(null));

      elements.crossingsTimeline.appendChild(li);
    });
  }

  /* ------------------------------------------------------------------------
     5. Bonus: Stylized Poetic Cartography Constellation Map (SVG)
     No fake lat/lon accuracy; places matched cities along a nocturnal arc
     linked by an animated Akai Ito crimson thread.
     ------------------------------------------------------------------------ */
  function renderConstellationMap(matches, nameA, nameB) {
    const container = elements.constellationMap;
    container.replaceChildren();

    const width = Math.max(960, matches.length * 185);
    const height = 380;
    const svgNS = "http://www.w3.org/2000/svg";

    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("class", "constellation-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute(
      "aria-label",
      `Stylized constellation map connecting ${matches.length} shared cities for ${nameA} and ${nameB}`
    );

    // Defs for crimson thread glow
    const defs = document.createElementNS(svgNS, "defs");
    const filter = document.createElementNS(svgNS, "filter");
    filter.setAttribute("id", "mapThreadGlow");
    filter.setAttribute("x", "-20%");
    filter.setAttribute("y", "-20%");
    filter.setAttribute("width", "140%");
    filter.setAttribute("height", "140%");

    const blur = document.createElementNS(svgNS, "feGaussianBlur");
    blur.setAttribute("stdDeviation", "3.2");
    blur.setAttribute("result", "blur");

    const merge = document.createElementNS(svgNS, "feMerge");
    const mergeBlur = document.createElementNS(svgNS, "feMergeNode");
    mergeBlur.setAttribute("in", "blur");
    const mergeOrig = document.createElementNS(svgNS, "feMergeNode");
    mergeOrig.setAttribute("in", "SourceGraphic");
    merge.append(mergeBlur, mergeOrig);
    filter.append(blur, merge);
    defs.appendChild(filter);
    svg.appendChild(defs);

    // Decorative Cartographic Meridians & Latitude Arcs
    const gridGroup = document.createElementNS(svgNS, "g");
    gridGroup.setAttribute("stroke", "rgba(255, 183, 197, 0.08)");
    gridGroup.setAttribute("fill", "none");
    gridGroup.setAttribute("stroke-width", "1");

    [95, 190, 285].forEach((y) => {
      const line = document.createElementNS(svgNS, "line");
      line.setAttribute("x1", "40");
      line.setAttribute("y1", String(y));
      line.setAttribute("x2", String(width - 40));
      line.setAttribute("y2", String(y));
      line.setAttribute("stroke-dasharray", "3 6");
      gridGroup.appendChild(line);
    });

    [160, 320, 480, 640, 800].forEach((x) => {
      const line = document.createElementNS(svgNS, "line");
      line.setAttribute("x1", String(x));
      line.setAttribute("y1", "36");
      line.setAttribute("x2", String(x));
      line.setAttribute("y2", String(height - 36));
      gridGroup.appendChild(line);
    });

    const outerRing = document.createElementNS(svgNS, "ellipse");
    outerRing.setAttribute("cx", String(width / 2));
    outerRing.setAttribute("cy", String(height / 2));
    outerRing.setAttribute("rx", "410");
    outerRing.setAttribute("ry", "148");
    outerRing.setAttribute("stroke", "rgba(255, 89, 125, 0.14)");
    gridGroup.appendChild(outerRing);

    svg.appendChild(gridGroup);

    // Subtle Japanese Compass Emblem (top-right corner)
    const compass = document.createElementNS(svgNS, "g");
    compass.setAttribute("transform", `translate(${width - 68}, 54)`);
    const compassCircle = document.createElementNS(svgNS, "circle");
    compassCircle.setAttribute("r", "22");
    compassCircle.setAttribute("fill", "rgba(36, 5, 13, 0.7)");
    compassCircle.setAttribute("stroke", "rgba(255, 183, 197, 0.25)");
    const compassText = document.createElementNS(svgNS, "text");
    compassText.setAttribute("text-anchor", "middle");
    compassText.setAttribute("dy", "5");
    compassText.setAttribute("fill", "#FFB7C5");
    compassText.setAttribute("font-size", "13");
    compassText.setAttribute("font-family", "Shippori Mincho, Georgia, serif");
    compassText.textContent = "北";
    compass.append(compassCircle, compassText);
    svg.appendChild(compass);

    // Compute stylized node coordinates along a poetic undulating wave
    const marginX = 115;
    const usableWidth = width - marginX * 2;
    const points = matches.map((match, idx) => {
      const t = matches.length === 1 ? 0.5 : idx / (matches.length - 1);
      const x = marginX + usableWidth * t;
      const waveOffset = matches.length === 1 ? 0 : Math.sin(idx * 1.65 + 0.4) * 62;
      const y = height / 2 + waveOffset;
      return { x, y, match, idx };
    });

    // Smooth Bezier Akai Ito Path connecting matched cities in chronological order
    if (points.length >= 1) {
      let pathD = "";
      if (points.length === 1) {
        pathD = `M 90,${points[0].y} Q ${points[0].x},${points[0].y - 36} ${width - 90},${points[0].y}`;
      } else {
        pathD = `M ${points[0].x},${points[0].y}`;
        for (let i = 0; i < points.length - 1; i++) {
          const p0 = points[i];
          const p1 = points[i + 1];
          const midX = (p0.x + p1.x) / 2;
          pathD += ` C ${midX},${p0.y} ${midX},${p1.y} ${p1.x},${p1.y}`;
        }
      }

      const threadGlowPath = document.createElementNS(svgNS, "path");
      threadGlowPath.setAttribute("d", pathD);
      threadGlowPath.setAttribute("fill", "none");
      threadGlowPath.setAttribute("stroke", "rgba(255, 59, 101, 0.35)");
      threadGlowPath.setAttribute("stroke-width", "6");
      threadGlowPath.setAttribute("stroke-linecap", "round");
      svg.appendChild(threadGlowPath);

      const threadPath = document.createElementNS(svgNS, "path");
      threadPath.setAttribute("d", pathD);
      threadPath.setAttribute("fill", "none");
      threadPath.setAttribute("stroke", "#FF3B65");
      threadPath.setAttribute("stroke-width", "2.6");
      threadPath.setAttribute("stroke-linecap", "round");
      threadPath.setAttribute("filter", "url(#mapThreadGlow)");
      threadPath.setAttribute("class", "map-thread-path");
      svg.appendChild(threadPath);
    }

    // City Constellation Nodes
    points.forEach(({ x, y, match, idx }) => {
      const g = document.createElementNS(svgNS, "g");
      g.setAttribute("class", "map-node");
      g.setAttribute("data-match-idx", String(idx));
      g.setAttribute("tabindex", "0");

      const ring = document.createElementNS(svgNS, "circle");
      ring.setAttribute("class", "node-ring");
      ring.setAttribute("cx", String(x));
      ring.setAttribute("cy", String(y));
      ring.setAttribute("r", "16");
      ring.setAttribute("fill", "rgba(255, 59, 101, 0.14)");
      ring.setAttribute("stroke", "#FF3B65");
      ring.setAttribute("stroke-opacity", "0.55");
      ring.setAttribute("stroke-width", "1.4");

      const core = document.createElementNS(svgNS, "circle");
      core.setAttribute("cx", String(x));
      core.setAttribute("cy", String(y));
      core.setAttribute("r", "6.5");
      core.setAttribute("fill", "#FFF7FA");
      core.setAttribute("stroke", "#FF3B65");
      core.setAttribute("stroke-width", "2.5");

      // Place label above or below alternatingly to prevent overlap
      const placeAbove = y > height / 2;
      const cityY = placeAbove ? y - 34 : y + 36;
      const yearY = placeAbove ? y - 52 : y + 54;

      const cityText = document.createElementNS(svgNS, "text");
      cityText.setAttribute("x", String(x));
      cityText.setAttribute("y", String(cityY));
      cityText.setAttribute("text-anchor", "middle");
      cityText.setAttribute("fill", "#FFF7FA");
      cityText.setAttribute("font-size", "19");
      cityText.setAttribute("font-weight", "600");
      cityText.setAttribute("font-family", "Cormorant Garamond, Georgia, serif");
      cityText.textContent = match.city;

      const yearText = document.createElementNS(svgNS, "text");
      yearText.setAttribute("x", String(x));
      yearText.setAttribute("y", String(yearY));
      yearText.setAttribute("text-anchor", "middle");
      yearText.setAttribute("fill", "#FFB7C5");
      yearText.setAttribute("font-size", "13");
      yearText.setAttribute("font-family", "Inter, sans-serif");
      yearText.textContent = match.yearRangeLabel;

      g.append(ring, core, cityText, yearText);

      g.addEventListener("mouseenter", () => highlightMatchIndex(idx));
      g.addEventListener("mouseleave", () => highlightMatchIndex(null));
      g.addEventListener("focus", () => highlightMatchIndex(idx));
      g.addEventListener("blur", () => highlightMatchIndex(null));
      g.addEventListener("click", () => {
        const card = elements.matchesGrid.querySelector(`[data-match-idx="${idx}"]`);
        if (card) card.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });

      svg.appendChild(g);
    });

    container.appendChild(svg);
  }

  /* ------------------------------------------------------------------------
     Sample Data Filler (Populates Inputs Only — Never Hardcodes Match Results)
     ------------------------------------------------------------------------ */
  function fillSampleJourneys() {
    clearAllErrors();

    elements.A.nameInput.value = "Aoi Takahashi";
    profileState.A.places = [
      { id: "sample-a1", city: "Kyoto", category: "Studied", startYear: 2016, endYear: 2020 },
      { id: "sample-a2", city: "Tokyo", category: "Lived", startYear: 2020, endYear: 2024 },
      { id: "sample-a3", city: "Paris", category: "Visited", startYear: 2022, endYear: 2022 },
    ];

    elements.B.nameInput.value = "Ren Sato";
    profileState.B.places = [
      { id: "sample-b1", city: "Osaka", category: "Lived", startYear: 2015, endYear: 2018 },
      { id: "sample-b2", city: "Kyoto", category: "Lived", startYear: 2018, endYear: 2021 },
      { id: "sample-b3", city: "Tokyo", category: "Visited", startYear: 2023, endYear: 2024 },
    ];

    ["A", "B"].forEach((key) => {
      elements[key].cityInput.value = "";
      elements[key].startInput.value = "";
      elements[key].endInput.value = "";
    });

    renderPlacesList("A");
    renderPlacesList("B");
  }

  /* ------------------------------------------------------------------------
     Continuous Falling Sakura Petals & Bioluminescent Fireflies Canvas
     ------------------------------------------------------------------------ */
  function initSakuraCanvas() {
    const canvas = document.getElementById("sakura-canvas");
    if (!canvas) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const PETAL_COLORS = ["#FFD1DC", "#FFB7C5", "#FF9EB5", "#FFE6EE"];
    const FIREFLY_COLORS = [
      { core: "255, 250, 224", halo: "255, 214, 120" },
      { core: "255, 244, 210", halo: "255, 174, 109" },
      { core: "255, 232, 240", halo: "255, 130, 165" },
    ];
    const PETAL_COUNT = window.innerWidth < 640 ? 18 : 32;
    const FIREFLY_COUNT = window.innerWidth < 640 ? 12 : 24;

    let width = 0;
    let height = 0;
    const petals = [];
    const fireflies = [];

    function resizeCanvas() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }

    function createPetal(randomY) {
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -20 - Math.random() * 80,
        size: 5.5 + Math.random() * 6.5,
        speedY: 0.55 + Math.random() * 0.95,
        speedX: -0.35 + Math.random() * 0.7,
        swayAmp: 0.4 + Math.random() * 0.9,
        swayPhase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.028,
        tilt: Math.random() * Math.PI,
        tiltSpeed: 0.015 + Math.random() * 0.025,
        opacity: 0.48 + Math.random() * 0.42,
        color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
      };
    }

    function createFirefly() {
      const palette = FIREFLY_COLORS[Math.floor(Math.random() * FIREFLY_COLORS.length)];
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 1.5 + Math.random() * 1.9,
        glowRadius: 12 + Math.random() * 16,
        angle: Math.random() * Math.PI * 2,
        speed: 0.22 + Math.random() * 0.42,
        turnSpeed: (Math.random() - 0.5) * 0.03,
        pulsePhase: Math.random() * Math.PI * 2,
        pulseSpeed: 0.018 + Math.random() * 0.026,
        palette,
      };
    }

    resizeCanvas();
    for (let i = 0; i < PETAL_COUNT; i++) {
      petals.push(createPetal(true));
    }
    for (let i = 0; i < FIREFLY_COUNT; i++) {
      fireflies.push(createFirefly());
    }

    window.addEventListener("resize", resizeCanvas, { passive: true });

    function drawPetal(p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.max(0.28, Math.abs(Math.cos(p.tilt))));
      ctx.globalAlpha = p.opacity;
      ctx.fillStyle = p.color;

      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.bezierCurveTo(p.size * 0.8, -p.size * 0.55, p.size * 0.85, p.size * 0.45, 0, p.size);
      ctx.bezierCurveTo(-p.size * 0.85, p.size * 0.45, -p.size * 0.8, -p.size * 0.55, 0, -p.size);
      ctx.fill();
      ctx.restore();
    }

    function drawFirefly(f) {
      const pulse = 0.18 + 0.82 * Math.pow((Math.sin(f.pulsePhase) + 1) * 0.5, 1.8);
      const r = f.glowRadius * (0.85 + 0.25 * pulse);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      grad.addColorStop(0, `rgba(${f.palette.core}, ${0.92 * pulse})`);
      grad.addColorStop(0.25, `rgba(${f.palette.halo}, ${0.52 * pulse})`);
      grad.addColorStop(0.65, `rgba(${f.palette.halo}, ${0.14 * pulse})`);
      grad.addColorStop(1, `rgba(${f.palette.halo}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(${f.palette.core}, ${0.95 * pulse})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function animate() {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.swayPhase += 0.018;
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.swayPhase) * p.swayAmp;
        p.rot += p.rotSpeed;
        p.tilt += p.tiltSpeed;

        if (p.y > height + 24 || p.x < -30 || p.x > width + 30) {
          petals[i] = createPetal(false);
        }

        drawPetal(petals[i]);
      }

      for (let i = 0; i < fireflies.length; i++) {
        const f = fireflies[i];
        f.pulsePhase += f.pulseSpeed;
        f.angle += f.turnSpeed + (Math.random() - 0.5) * 0.04;
        f.x += Math.cos(f.angle) * f.speed;
        f.y += Math.sin(f.angle) * f.speed - 0.08;

        if (f.x < -30) f.x = width + 30;
        if (f.x > width + 30) f.x = -30;
        if (f.y < -30) f.y = height + 30;
        if (f.y > height + 30) f.y = -30;

        drawFirefly(f);
      }

      requestAnimationFrame(animate);
    }

    requestAnimationFrame(animate);
  }

  /* ------------------------------------------------------------------------
     Interactive Mouse Pointer Light Glow
     ------------------------------------------------------------------------ */
  function initCursorGlow() {
    const glowEl = document.getElementById("cursor-glow");
    if (!glowEl) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const HALF_SIZE = 75;

    let targetX = -999;
    let targetY = -999;
    let currentX = -999;
    let currentY = -999;
    let isVisible = false;
    let rafId = null;

    function renderGlow() {
      if (prefersReducedMotion) {
        currentX = targetX;
        currentY = targetY;
      } else {
        currentX += (targetX - currentX) * 0.22;
        currentY += (targetY - currentY) * 0.22;
      }

      glowEl.style.transform = `translate3d(${currentX - HALF_SIZE}px, ${currentY - HALF_SIZE}px, 0)`;

      const stillMoving =
        Math.abs(targetX - currentX) > 0.35 || Math.abs(targetY - currentY) > 0.35;
      if (isVisible && stillMoving && !prefersReducedMotion) {
        rafId = requestAnimationFrame(renderGlow);
      } else {
        rafId = null;
      }
    }

    function handlePointerMove(event) {
      targetX = event.clientX;
      targetY = event.clientY;

      if (!isVisible) {
        currentX = targetX;
        currentY = targetY;
        isVisible = true;
        glowEl.classList.add("is-active");
      }

      if (!rafId) {
        rafId = requestAnimationFrame(renderGlow);
      }
    }

    function handlePointerLeave() {
      isVisible = false;
      glowEl.classList.remove("is-active");
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
  }

  /* ------------------------------------------------------------------------
     Event Binding & Initialization
     ------------------------------------------------------------------------ */
  function bindProfileEvents(personKey) {
    const controls = elements[personKey];

    controls.addBtn.addEventListener("click", () => addPlaceToProfile(personKey));

    [
      controls.cityInput,
      controls.categorySelect,
      controls.startInput,
      controls.endInput,
    ].forEach((inputEl) => {
      inputEl.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          addPlaceToProfile(personKey);
        }
      });
    });

    controls.nameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        controls.cityInput.focus();
      }
    });

    controls.nameInput.addEventListener("input", () => {
      if (controls.errorEl.textContent) setInlineError(personKey, "");
    });
  }

  function init() {
    bindProfileEvents("A");
    bindProfileEvents("B");

    renderPlacesList("A");
    renderPlacesList("B");

    elements.discoverBtn.addEventListener("click", handleDiscoverClick);
    elements.loadSampleBtn.addEventListener("click", fillSampleJourneys);

    const crossingsNavLink = document.querySelector('a[href="#results"]');
    if (crossingsNavLink) {
      crossingsNavLink.addEventListener("click", (event) => {
        if (elements.resultsSection.hidden) {
          event.preventDefault();
          elements.discoverBtn.scrollIntoView({ behavior: "smooth", block: "center" });
          showDiscoverFeedback(
            "Add places for both profiles and click Discover Overlapping Paths to view crossings.",
            "loading"
          );
        }
      });
    }

    if (elements.heroCta) {
      elements.heroCta.addEventListener("click", () => {
        setTimeout(() => elements.A.nameInput.focus({ preventScroll: true }), 450);
      });
    }

    initSakuraCanvas();
    initCursorGlow();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
