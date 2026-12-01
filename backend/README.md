# Paths Crossed — Backend

Backend API for **Paths Crossed**, a web application that identifies where and when two people's life paths overlapped.

## What the Backend Does

- Registers people with their name and a list of places they have `Lived`, `Studied`, or `Visited`, along with `startYear` and `endYear`.
- Validates all input fields and stores registered people in memory (records reset when the server restarts).
- Compares two registered people to find overlapping cities (ignoring capitalization and extra spaces) and overlapping year ranges.
- Returns matched crossings sorted chronologically by `overlapStart` in ascending order so the frontend can render both the timeline and the constellation map.

## Technologies Used

- **Node.js** (CommonJS)
- **Express.js** (`^5.3.0`)
- **CORS** (`^2.8.6`)

## Folder Structure

```text
backend/
├── README.md
├── package.json
├── package-lock.json
└── src/
    ├── server.js
    ├── routes/
    │   └── people.js
    └── services/
        └── matchEngine.js
```

## Installation Requirements

- **Node.js** and **npm** installed.
- From the `backend/` directory, install dependencies if `node_modules` is not already present:

```powershell
cd backend
npm.cmd install
```

*(Note: In PowerShell, use `npm.cmd` if `npm` is blocked by execution policy.)*

## How to Start the Backend

From the `backend/` folder:

```powershell
npm.cmd start
```

Or directly with Node.js:

```powershell
node src/server.js
```

The server runs on `http://localhost:5000` by default (override with the `PORT` environment variable).

## API Endpoints

### 1. Health Check — `GET /`

Confirms the backend is running.

**Response (`200 OK`):**
```json
{
  "message": "Paths Crossed backend is running"
}
```

### 2. Register Person — `POST /api/people`

Registers a person and returns their generated ID.

**Validation Rules:**
- `name`: non-empty string
- `places`: non-empty array of place objects
- `city`: non-empty string
- `category`: must be `"Lived"`, `"Studied"`, or `"Visited"`
- `startYear`, `endYear`: integers between `1900` and `2100`, with `endYear >= startYear` (single-year stays where `startYear === endYear` are valid)

**Example Request:**
```json
{
  "name": "Aoi Takahashi",
  "places": [
    {
      "city": "Kyoto",
      "category": "Studied",
      "startYear": 2016,
      "endYear": 2020
    }
  ]
}
```

**Example Response (`201 Created`):**
```json
{
  "id": "1"
}
```

### 3. Find Crossings — `GET /api/matches/:idA/:idB`

Compares two registered people by their IDs and returns chronological city/year overlaps.

**Example Response (`200 OK`):**
```json
{
  "matches": [
    {
      "city": "Kyoto",
      "overlapStart": 2018,
      "overlapEnd": 2020,
      "personACategory": "Studied",
      "personBCategory": "Lived"
    }
  ]
}
```

- Returns `{ "matches": [] }` when there are no overlapping cities/years.
- Identical crossing tuples caused by duplicate entries are deduplicated, while distinct crossings in the same city across different year ranges or categories are preserved and sorted chronologically by `overlapStart` ascending.
- Returns `400 Bad Request` if `idA === idB` (cannot compare a person with themselves).
- Returns `404 Not Found` if either `idA` or `idB` does not exist.
- Unknown routes return `404 Not Found` with `{ "error": "Endpoint not found." }`.

## How to Test Using PowerShell

With the server running in one terminal (`npm.cmd start` inside `backend/`), open another PowerShell terminal and run:

```powershell
# 1. Check root endpoint
Invoke-RestMethod -Uri "http://localhost:5000/" -Method Get

# 2. Register Person A
$personA = @{
  name = "Aoi Takahashi"
  places = @(
    @{ city = "Kyoto"; category = "Studied"; startYear = 2016; endYear = 2020 },
    @{ city = "Tokyo"; category = "Lived"; startYear = 2021; endYear = 2024 }
  )
} | ConvertTo-Json -Depth 3

$resA = Invoke-RestMethod -Uri "http://localhost:5000/api/people" -Method Post -ContentType "application/json" -Body $personA
$resA

# 3. Register Person B
$personB = @{
  name = "Kenji Sato"
  places = @(
    @{ city = "  kyoto "; category = "Lived"; startYear = 2018; endYear = 2022 }
  )
} | ConvertTo-Json -Depth 3

$resB = Invoke-RestMethod -Uri "http://localhost:5000/api/people" -Method Post -ContentType "application/json" -Body $personB
$resB

# 4. Find Crossings
Invoke-RestMethod -Uri "http://localhost:5000/api/matches/$($resA.id)/$($resB.id)" -Method Get | ConvertTo-Json -Depth 3
```
