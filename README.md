# OutThere

> Life beyond the usual.

## 1. Project name and description
OutThere is a planned MERN application that helps people escape repetitive routines through personalized real-world side quests. Users discover activities suited to their mood, time, budget and interests, complete adventures and collect memories.

**Status:** Planning stage. Features and commands below describe the intended implementation, not a verified working release.

## 2. Features and functionality
- User registration and login.
- Curated quest library with mood, category, duration, cost and company filters.
- Randomized recommendations with recent-quest avoidance.
- Accept, skip, abandon and complete quests.
- Private adventure journal with reflections and ratings.
- Adventure passport with achievements and progress.
- Responsive interface, validation and accessible error states.

## 3. Technologies used
Planned: MongoDB, Express.js, React, Node.js, Mongoose, Vite, JWT, bcrypt, Zod, Vitest and Supertest. Final dependency choices will be recorded after implementation.

## 4. Application architecture
```mermaid
flowchart TD
  A[React client] -->|REST API| B[Express server]
  B --> C[Authentication and validation]
  C --> D[Quest and journal services]
  D --> E[(MongoDB)]
```

Planned structure:
```
client/       React pages, components, API client
server/       Routes, controllers, services, models, middleware
server/tests/ Automated tests
docs/         Demonstration and development evidence
```

Data models: User, Quest, Adventure. Achievements are derived from completed adventures. Server-side rules enforce ownership and prevent duplicate completion rewards.

## 5. Setup and installation instructions
Planned prerequisites: Node.js 22+, npm, Git and MongoDB (local or Atlas).
```bash
git clone https://github.com/yaadershy/OutThere.git
cd OutThere
npm --prefix server install
npm --prefix client install
```
Create server/.env from the planned .env.example with MONGODB_URI, JWT_SECRET, PORT and CLIENT_ORIGIN. Never commit credentials. Configure the client API base URL in client/.env.

These commands are provisional until the application files exist.

## 6. Instructions to run the application
Planned commands (not yet runnable):
```bash
npm --prefix server run seed
npm --prefix server run dev
# In a second terminal
npm --prefix client run dev
```
Expected local addresses: frontend http://localhost:5173 and API http://localhost:5000.
Planned tests: npm --prefix server test and npm --prefix client test.

## 7. Screenshots or short demonstration
Pending implementation. Add actual screenshots of discovery, quest completion, journal and passport, plus a demo link if deployed.

## 8. AI development experience — Code0
Required extension: [Code0 for VS Code](https://marketplace.visualstudio.com/items?itemName=frigga.code0).

Code0 has not yet been used or verified in this project. ChatGPT assisted with initial planning and README drafting; this is not a substitute for Code0. Record actual prompts, suggestions, changes, independent checks and outcomes during development.

## 9. Specific Code0 development tasks
The following are planned activities, not completed usage claims.

| Task | Independent verification | Outcome |
| --- | --- | --- |
| Review MongoDB schemas and indexes | Inspect models and run database tests | Pending |
| Review quest recommendation logic | Test hard filters, novelty and empty results | Pending |
| Assist React component development | Check responsive UI and user flows | Pending |
| Review completion API | Test authorization and duplicate requests | Pending |
| Debug and refactor | Run tests and review changes | Pending |

## Development plan
- Phase 1: Scaffold client/server, environment examples, data models and seed library.
- Phase 2: Implement authentication, recommendation service and adventure lifecycle.
- Phase 3: Build discovery UI, active quests, journal and passport.
- Phase 4: Test invalid input, authorization, empty results, duplicate completion and database operations.
- Phase 5: Capture actual demo, document Code0 evidence, verify clean installation and prepare submission.

## Scope and limitations
Initial release excludes live location tracking, multiplayer, external AI APIs and photographic verification. Quest completion is self-reported. Budget estimates are approximate. Recommendations use curated safe activities and never relax hard budget or time limits without user consent.
