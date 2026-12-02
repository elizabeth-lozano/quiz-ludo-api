# User guide: Quiz Ludo API

How each kind of user works with the API. Base URL: https://quiz-ludo-lozano.onrender.com/api/v1. Every endpoint can be tried in Swagger UI at `/docs/`. The free server sleeps when nobody uses it, so the first request after a pause can take about a minute.

## Players

1. **Create an account.** Send `POST /auth/register` with `school_id` (like `2099-1001`), `full_name`, `email` and a `password` of 8 to 72 characters with a letter and a number. You always get the role PLAYER. A school ID or email that is already used answers 409 (`SCHOOL_ID_TAKEN` or `EMAIL_TAKEN`).
2. **Log in and keep the token.** Send `POST /auth/login` with your `school_id` and `password`. The answer holds a `token` that lasts one hour. Send it in every later request as the header `Authorization: Bearer <token>`. A wrong password and an unknown school ID get the same 401 `INVALID_CREDENTIALS`. After one hour, or after any 401, log in again.
3. **Join a game.** The host gives you a 6-digit code. Send `POST /sessions/{code}/players` with a `nickname` of 2 to 24 characters. The answer gives you a color and your seat. Joining again with the same account is not an error: you get the same seat and the same score back (200 instead of 201). You can only take a new seat while the game is still in the lobby, a game holds at most 4 players, a nickname can be used once per game, and you can only be in one running game at a time (409 `SESSION_NOT_JOINABLE`, `SESSION_FULL`, `NICKNAME_TAKEN`, `ALREADY_IN_GAME`).
4. **Play.** When the host starts the game, read the question with `GET /sessions/{code}/question`. It shows the text, the time limit and the choices, and never says which one is correct. Answer with `POST /sessions/{code}/answers` and `{ "question_id": ..., "choice_id": ... }`. You get one answer per question. The server measures your time itself: a correct answer scores `round(1000 × (1 − elapsed ÷ (2 × limit)))`, so a faster answer earns more (for example 750 points at 10 seconds with a 20-second limit), and a wrong or late answer scores 0. Wait for the host to move to the next question and ask again.
5. **See the result.** After the host closes the game, read `GET /sessions/{code}/leaderboard`. Players with the same score share a place (1, 2, 2, 4). While the game is still running, only the host can read the board (403 for players).

A player counts as having **completed** a game if they stayed until it ended and were not replaced by a bot. In this version no endpoint replaces a player with a bot, so every human player who joined a game that ended has completed it.

## Hosts

An admin promotes your account to HOST first (see Admins). Then:

1. **Prepare the content of a game.** Create a question set with `POST /question-sets` (`title`, `category`, optional `description`). Add questions with `POST /question-sets/{id}/questions`: the question `text`, a `time_limit_sec` from 5 to 60, and 2 to 4 `choices`, exactly one with `is_correct: true`. The server numbers the questions in order. You can change or delete a question, add a cover picture (one PNG or JPEG up to 1 MB) with `PUT /question-sets/{id}/cover`, and list or search your sets with `GET /question-sets?q=&sort=&page=`. Once a game has used a set, its questions are frozen (409 `QUESTION_SET_IN_USE`).
2. **Start a game and show the code.** Send `POST /sessions` with the `set_id`. The answer holds the 6-digit `code`. Show it to the players, and watch them arrive with `GET /sessions/{code}/players`.
3. **Run the game to the end.** Start it with `PATCH /sessions/{code}` and `{ "status": "RUNNING" }`: question 1 goes live and the server clock starts. When the players have answered, show the next question with `{ "current_position": 2 }`, then 3, and so on. You can only move to the next question, never skip one (409 `NOT_NEXT_QUESTION`), and after the last question you get 409 `NO_MORE_QUESTIONS`. End the game with `{ "status": "CLOSED" }`. You can read the leaderboard at any time with `GET /sessions/{code}/leaderboard`.

## Admins

An admin manages accounts. `GET /users` lists every account (never with passwords), and `PATCH /users/{id}/role` with `{ "role": "HOST" }` promotes a registered account (the roles are PLAYER, HOST and ADMIN). An admin cannot change their own role (409 `CANNOT_CHANGE_OWN_ROLE`). The first admin on a new server is created when the server starts, from the environment variables `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD`, so the live server needs no seed data.

## The Library Game Hub

The Hub reads the finished games with `GET /results` and the header `X-Hub-Key`. The optional `?since=` (a date and time like `2026-10-20T00:00:00Z`) returns only games that ended after it. Each game lists its `session_code`, when it started and ended, every player with `school_id`, `nickname`, `score`, `completed` and `rank`, and a `podium` of the top three. A game appears only after the host closes it. Without the key the answer is 401 `HUB_KEY_REQUIRED`, and a `since` that is not a date answers 400. `GET /health` and `GET /game-info` need no key.

## When something goes wrong

Every error has the same shape: `{ "error": { "code": "...", "message": "..." } }`. Read the `code` in a program and the `message` as a person. A bad body can also carry a `details` list with the field and the problem. These are the codes a user is most likely to meet:

| Status | Code | What it means and what to do |
|---|---|---|
| 400 | `VALIDATION_FAILED` | A field is missing or outside its limits. Read `details`. |
| 400 | `CHOICE_NOT_IN_QUESTION` | The choice you sent belongs to another question. |
| 401 | `AUTH_REQUIRED`, `INVALID_TOKEN` | No token, or a bad or old one. Log in again. |
| 401 | `INVALID_CREDENTIALS` | Wrong school ID or password. |
| 403 | `FORBIDDEN` | You are logged in but your role or seat does not allow this. |
| 404 | `SESSION_NOT_FOUND` | No game has that code. |
| 409 | `SESSION_NOT_RUNNING` | The game has not started, or it has ended. |
| 409 | `NOT_CURRENT_QUESTION` | You answered a question that is not the one being asked now. |
| 409 | `ALREADY_ANSWERED` | You already answered this question. |
| 409 | `NICKNAME_TAKEN`, `SESSION_FULL`, `ALREADY_IN_GAME` | You cannot take that seat. Choose another nickname or finish your other game. |
| 409 | `QUESTION_SET_IN_USE` | A game used this set, so it cannot change or be deleted. |
| 413 | `FILE_TOO_LARGE` | The cover picture is bigger than 1 MB. |
