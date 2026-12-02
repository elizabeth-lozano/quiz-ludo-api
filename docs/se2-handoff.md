# SE2 handoff: building the Quiz Ludo frontend

## Connection

| Item | Value |
|---|---|
| Base URL (production) | https://quiz-ludo-lozano.onrender.com/api/v1 |
| Base URL (local) | http://localhost:3001/api/v1 |
| Contract | Hub Contract v1.3; Swagger UI at `/docs/`, `src/docs/openapi.yaml` |
| CORS | The server only accepts browser requests from the origins in `CORS_ORIGINS`. Add the address of your frontend to that variable in the Render service (separate several with commas, for example `http://localhost:5173,https://my-frontend.example`), then redeploy. Local development at `http://localhost:5173` is already allowed. |
| Login | Send `POST /auth/login` with `school_id` and `password`. Keep the `token` in memory (or `sessionStorage`) and send `Authorization: Bearer <token>` on every request. The token lasts one hour (`expires_in` is 3600 seconds). On any 401, discard the token and show the login screen. |
| First request | The free server sleeps after 15 minutes without requests, and the first request afterwards takes about a minute. Show a "waking up the server" message and call `GET /health` first. |

## Screens and the endpoints they use

| Screen | Endpoints |
|---|---|
| Register and log in | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Host: my question sets | `GET /question-sets` (paged, `?q=`, `?sort=`), `POST /question-sets`, `PATCH /question-sets/{id}`, `DELETE /question-sets/{id}`, `PUT /question-sets/{id}/cover` |
| Host: question editor | `GET /question-sets/{id}?include=questions`, `POST /question-sets/{id}/questions`, `PATCH` and `DELETE /question-sets/{id}/questions/{questionId}` |
| Host: lobby (shows the code) | `POST /sessions`, `GET /sessions/{code}`, `GET /sessions/{code}/players`, `PATCH /sessions/{code}` with `status: RUNNING` |
| Host: live game | `GET /sessions/{code}/question`, `PATCH /sessions/{code}` with `current_position` or `status: CLOSED`, `GET /sessions/{code}/leaderboard` |
| Player: join | `POST /sessions/{code}/players` (201 the first time, 200 on a rejoin) |
| Player: play | `GET /sessions/{code}/question`, `POST /sessions/{code}/answers` |
| Final leaderboard | `GET /sessions/{code}/leaderboard` |
| Admin: accounts | `GET /users`, `PATCH /users/{id}/role` |

## Known limits and the SE2 backlog

In priority order:

1. **The dice and board mechanic is not built.** The game plays as question, answer, score, leaderboard. The `players` table already has `token_1_pos` and `token_2_pos`, and `game_sessions` keeps columns for the roll (`roll_pending`, `roll_deadline`, `last_die`), but no endpoint uses them. Next work: a rolls endpoint, moves and captures.
2. **No live updates.** The API has no websockets or push messages. The frontend must poll `GET /sessions/{code}/question` and `GET /sessions/{code}/players` every second or two, and the host moves to the next question by hand. A server timer that closes a question after its time limit is not built.
3. **No leave endpoint and no bots.** A player cannot leave a game, and empty seats stay empty, so `/results` marks every human player as completed. The design called for `DELETE /sessions/{code}/players/me` and for bots that take over a seat.
4. **Two lists are not paged.** `GET /users` and `GET /sessions/{code}/players` answer a plain array, while the other lists answer `{ data, meta }`.
5. **Cover pictures do not survive a restart.** Render's free plan has no persistent disk, so uploaded covers disappear when the service restarts. Move them to object storage.
6. **The free database expires about 31 December 2026.** Create a new one and redeploy before then. The free service also sleeps when idle.
7. **The game description is unchanged.** `GET /game-info` still carries the original sentence about rolling the dice, which becomes true again when item 1 is built.
