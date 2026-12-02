# Technical specification: Quiz Ludo API

Version 1.0.0, SE1 final build. Developer: Elizabeth Lozano (elizabeth-lozano), BSCS 3-1. Group: Group 10.

## 1. Purpose and scope

Quiz Ludo is a quiz game for classrooms and the library, for 1 to 4 players at a time. A host (a teacher or librarian) writes question sets, and each set has a category, questions, and 2 to 4 choices per question with exactly one correct choice. Players log in with their school account, join a game with a 6-digit code and a nickname, and answer the questions one at a time. The server measures how fast each answer arrives and scores it, then ranks the players on a leaderboard. The Library Game Hub reads three things from the API: `/health` to know the game is alive, `/game-info` to list the game, and `/results` (with a secret key) to read the finished games, their players and the podium.

SE1 covers the backend API in this repository: accounts, question bank, gameplay, tests, documentation and deployment on Render. SE2 will add the frontend that uses this API.

Three things in the original Week 3 to 7 design set changed in the build (the design set described a Flask and SQLite game): the stack is Express 5 and PostgreSQL, a player now needs a login account instead of only a nickname (Design Change Notice 01), and the dice and board mechanic was postponed, so the game built here is the scoring game: question, answer, score, leaderboard. Bots and the leave-game endpoint were postponed with it. The SE2 handoff lists them in the backlog.

## 2. Architecture

![Architecture](diagrams/architecture.png)

One request travels through these steps, in this order. `helmet` adds safe headers, then the CORS rule checks the origin, then `express.json` reads the body. The router first serves the three Hub endpoints and the documentation, which need no login. After that `currentUser` reads the `Authorization: Bearer` token and puts the account on the request. The route's guard `requireUser(roles)` then decides who may continue (401 or 403), and only after that the validator checks the input (400). The controller reads the clean input with `matchedData`, calls a service, and picks the status code. The service applies the game rules and asks a repository for data. The repository runs the query through a Sequelize model on PostgreSQL. Any error ends in one handler that answers `{ "error": { "code", "message" } }`, and a database rule that was broken is translated by `constraint-map.js`.

| Layer | Folder | Responsibility | Never |
|---|---|---|---|
| Routes | `src/routes` | Map a URL and a verb to one controller, and list which roles may call it | Contain game logic |
| Validators | `src/validators` | Check every input (body, URL, query) against the data dictionary limits | Touch the database |
| Controllers | `src/controllers` | Read the clean input with `matchedData`, call one service, choose the status code and the JSON shape | Contain SQL or game rules |
| Services | `src/services` | Apply the game rules: the order of the answer checks, who may see the leaderboard, how a player joins or rejoins | Use `req` or `res` |
| Repositories | `src/repositories` | The only place that queries the data (Sequelize and the one SQL query for `/results`) | Decide game rules |
| Models | `src/models` | Describe each of the 7 tables as a JavaScript object and their associations | Hold logic beyond describing a table |

## 3. Data

The database has 7 tables: `users`, `question_sets`, `questions`, `choices`, `game_sessions`, `players` and `answers`. They are built by 13 migrations, in order, and every table and column is described in [data-dictionary.md](data-dictionary.md). The `game_sessions` and `players` tables keep a few columns from the original design (`roll_pending`, `roll_deadline`, `last_die`, `last_event`, `winner_nickname`, `token_1_pos`, `token_2_pos`, and the older `q_started_at`) that no endpoint uses, because they belong to the postponed dice mechanic.

![ERD](diagrams/erd.png)

The database enforces these rules by itself, so a bug in the code cannot break them. The ones a client can hit become a 409 through `src/errors/constraint-map.js`:

| Rule in the database | What it protects | Code the client gets |
|---|---|---|
| UNIQUE `school_id` and UNIQUE `email` on `users` | One account per person | `SCHOOL_ID_TAKEN`, `EMAIL_TAKEN` |
| UNIQUE (`session_id`, `user_id`) on `players` | One seat per account per game, so a rejoin returns the same seat | handled in the service as a rejoin (201 the first time, 200 after) |
| UNIQUE (`session_id`, `nickname`) on `players` | A nickname is used once in a game | `NICKNAME_TAKEN` |
| UNIQUE (`session_id`, `color`) on `players` | One color per player in a game | none: the service picks a free color |
| UNIQUE (`player_id`, `question_id`) and UNIQUE (`player_id`, `q_index`) on `answers` | One answer per player per question | `ALREADY_ANSWERED` |
| UNIQUE (`set_id`, `position`) on `questions` | Two questions never share a position | `POSITION_CONFLICT` |
| FOREIGN KEY `game_sessions.set_id` with no cascade | A question set that a game used cannot be deleted | `QUESTION_SET_IN_USE` |
| CHECK role in PLAYER, HOST, ADMIN on `users` | Only the three known roles | none: the validator stops it first |
| CHECK `time_limit_sec` from 5 to 60, `choice_index` from 0 to 3, `score` not below 0, `response_time_ms` not below 0, `color` one of four | Values inside their limits | none: the validators stop them first |
| CHECK `status` in LOBBY, RUNNING, CLOSED on `game_sessions` | A game is always in a known state | none: the service controls changes |

A constraint that is not in the map still answers 409 with the code `CONFLICT`, never a 500.

## 4. Security

| Concern | Decision |
|---|---|
| Passwords | Stored only as a bcrypt hash (cost 10, 60 characters) in `users.password_hash`. The hash is hidden by default in the model and is never returned. A password has 8 to 72 characters with a letter and a number, because bcrypt reads only 72 bytes. |
| Login and tokens | `POST /auth/login` returns a JWT that lasts one hour, signed with `JWT_SECRET`. It is sent as `Authorization: Bearer <token>`. A missing or changed token answers 401. |
| Roles | Three roles: PLAYER, HOST, ADMIN. Registering always creates a PLAYER and ignores any `role` in the body, and only an admin can promote an account. A role is checked by `requireUser('HOST', 'ADMIN')` on the route, before validation, so strangers learn nothing about the rules (401 if unknown, 403 if known but not allowed). |
| Input | Every body, URL parameter and query is validated with express-validator against the limits in the data dictionary, and bad input answers 400 `VALIDATION_FAILED`. Sort columns are an allow-list (`title`, `category`, `created_at`) because a column name cannot be sent as a SQL parameter. Searches are bound as parameters. |
| Your game's trust boundary | The server decides time and score. An answer carries only `question_id` and `choice_id`. The server measures the time from `question_started_at` with its own clock and calculates the points, so a client can never claim a fast answer. The question endpoint never reveals which choice is correct. |
| Browsers (CORS) | Only the origins listed in `CORS_ORIGINS` may read answers in a browser. `helmet` adds safe headers. CORS does not stop curl or Postman, so it does not protect `/results`. |
| The Hub | `/results` needs the `X-Hub-Key` header and answers 401 `HUB_KEY_REQUIRED` without it. The key is compared in constant time, and it lives only in the environment (`HUB_API_KEY`), never in the repository. |

Uploaded covers accept one PNG or JPEG of at most 1 MB and are renamed by the server, so a client never chooses a file name.

## 5. Quality

The project has more than 55 Jest tests that run over 80% of the lines in `src`. They are unit tests that replace the repositories with `jest.mock` (the scoring formula at its edges, the ranking with ties, the answer checks, the login failures) and HTTP tests with supertest that send real requests through every layer (accounts, the question bank, and one whole game). They run on their own database, `<DB_NAME>_test`, which is rebuilt on every run, so my own data is never touched. The Postman collection has 123 requests and 192 tests and passes on a fresh database, and it plays a whole game that `/results` reports. A second collection of 25 requests plays one game on the live server. The automatic check "CS 313 check" runs on GitHub after every push and every line from A to O passes on `main`.

## 6. Deployment

The API runs on Render's free plan as a web service with a free PostgreSQL database, both created from `render.yaml` as a Blueprint. The start command is `npm run start:render`: it runs the migrations, creates the first admin from the environment variables `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD`, and starts the server. No seed data is loaded on the server. Secrets (`HUB_API_KEY`, `CORS_ORIGINS`, `ADMIN_SCHOOL_ID`, `ADMIN_PASSWORD`) are typed into Render and never written in the file, and `JWT_SECRET` is generated by Render. The live address is https://quiz-ludo-lozano.onrender.com/api/v1, and Swagger UI is at `/api/v1/docs/`.

Free plan limits: the service sleeps after 15 minutes without requests and the first request afterwards takes about a minute. The free database was created on 1 December 2026 and expires 30 days later, about 31 December 2026. There is no persistent disk, so uploaded cover pictures disappear when the service restarts.

## 7. Decisions and their reasons

| Decision | Reason | Alternative not taken |
|---|---|---|
| The server measures the time and the score; an answer carries only `question_id` and `choice_id` | Anything a client sends can be edited, so a client-sent time would let a player claim a fast answer. The cost: network delay counts against the player. | The client sends its own elapsed time |
| PostgreSQL with constraints that enforce the rules (one answer per question, one seat per account, one correct choice per question in the validator and UNIQUE keys in the tables) | The rule holds even if my code has a bug, and the service explains the failure as a clear 409. The cost: migrations and constraint names to write and map. | A document database, or checking rules only in code |
| The score is added with `increment()` inside a transaction together with the answer | Two answers at the same moment cannot overwrite each other's points, and an answer is never saved without its points. The cost: a little more code than reading and writing the score. | Read the score, add, and write it back |
| The dice and board mechanic, the bots and the leave-game endpoint were postponed | I finished a complete scoring game from login to leaderboard first, so every required endpoint works and is tested. The cost: the API plays a simpler game than the original design, and the backlog holds the rest. | Build the dice mechanic before the scoring game was complete |
| "Completed" means the player stayed until the game ended and was not replaced by a bot (`is_bot = FALSE`) | The Hub needs a clear yes or no for each player. The cost: with no leave endpoint yet, every human player counts as completed. | Count a player as completed only if they answered every question |
| Registering always creates a PLAYER, and only an admin can promote an account to HOST | Nobody can make themselves a host or an admin by sending a role in the body. The cost: an extra step before a new host can create question sets. | Let the person choose their role when registering |
| No seed data on the live server, and the first admin comes from environment variables | My demo password is in the README, so seeded accounts would be open to anyone. The cost: the live database starts empty, so accounts must be registered before a game can be played there. | Run the seeders on Render |
