# Changelog

All notable changes, newest first.

## 1.0.0 (Weeks 15 to 16): live API, documentation and portfolio
- OpenAPI 3 document for all 26 operations, with Swagger UI at `/api/v1/docs/` and an Authorize button for the login token.
- Deployed on Render from `render.yaml`: a web service and a free PostgreSQL database. `npm run start:render` runs the migrations, creates the first admin from environment variables and starts the server. No seed data on the server.
- The README names the live API, shows the check badge and explains the deployment.
- Portfolio in `docs/`: technical specification, data dictionary and API reference (both generated), user guide, SE2 handoff, and six diagrams redrawn to match the built API.
- A second Postman collection plays a whole game on the live server.

## 0.4.0 (Week 14): server preparation and automated tests
- `helmet` safe headers and a CORS allowlist from `CORS_ORIGINS`.
- `DATABASE_URL` and SSL support, so the same code runs on Render.
- Jest unit tests with `jest.mock` and supertest HTTP tests, on their own `<DB_NAME>_test` database, running over 80% of the lines.

## 0.3.0 (Week 13): question bank and gameplay
- Question lists with paging, search and an allow-listed sort, always answered as `{ data, meta }`.
- Questions and their choices saved together in one transaction, and a cover picture upload (one PNG or JPEG, at most 1 MB).
- Gameplay: a server clock, answers scored by speed, one answer per player per question, the next question only, a leaderboard where equal scores share a place, and closing a game so `/results` lists it.
- Postman folders "Question bank" and "Play a whole game": 123 requests in all.

## 0.2.0 (Week 12): accounts and security
- Register (always a PLAYER), login with a JWT, and `GET /auth/me`.
- Passwords stored only as bcrypt hashes. A wrong password and an unknown school ID get the same 401.
- Roles PLAYER, HOST and ADMIN, with admin routes to list accounts and change roles.

## 0.1.0 (Weeks 10 to 11): foundation
- Express 5 and PostgreSQL project with seven migrations, seed data, `/health`, `/game-info` and `/results` with the Hub key.
- Question sets, sessions and join or rejoin endpoints, input validation, one error format and a map from database rules to 409 answers.
