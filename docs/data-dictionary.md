# Data dictionary

Generated from the database by `npm run docs:dictionary` on 2026-12-02, then described by hand.

### `answers`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `answer_id` | integer | no | auto number | ; PK | Unique number of the answer. |
| `player_id` | integer | no |  | ; FK REFERENCES players(player_id) ON DELETE CASCADE; UNIQUE (uq_answers_player_question_round); UNIQUE (uq_answers_player_question) | The seat (player) that gave this answer. |
| `question_id` | integer | no |  | ; FK REFERENCES questions(question_id) ON DELETE RESTRICT; UNIQUE (uq_answers_player_question) | The question that was answered. |
| `choice_id` | integer | no |  | ; FK REFERENCES choices(choice_id) ON DELETE RESTRICT | The choice the player picked. |
| `q_index` | integer | no |  | ; UNIQUE (uq_answers_player_question_round) | The position of the question in the game when it was answered. Together with player_id it allows one answer per question. |
| `is_correct` | boolean | no |  |  | True if the picked choice was the correct one. |
| `response_time_ms` | integer | no |  | ; CHECK (ck_answers_response_time_not_negative) | Milliseconds from the start of the question to the answer, measured by the server. It can never be negative. |
| `answered_at` | timestamp with time zone | no | `now()` |  | When the answer was saved. |

### `choices`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `choice_id` | integer | no | auto number | ; PK | Unique number of the choice. |
| `question_id` | integer | no |  | ; FK REFERENCES questions(question_id) ON DELETE CASCADE; UNIQUE (uq_choices_question_index) | The question this choice belongs to. |
| `choice_index` | smallint | no |  | ; UNIQUE (uq_choices_question_index); CHECK (ck_choices_index_0_to_3) | The place of the choice in its question, 0 to 3. It is unique inside the question. |
| `choice_text` | character varying(200) | no |  |  | The text of the choice shown to players, up to 200 characters. |
| `is_correct` | boolean | no | `false` |  | True for the one correct choice of a question. Players never see it. |

### `game_sessions`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `session_id` | integer | no | auto number | ; PK | Unique number of the game. |
| `set_id` | integer | no |  | FK REFERENCES question_sets(set_id);  | The question set this game plays. A set that a game used cannot be deleted. |
| `host_id` | integer | no |  | ; FK REFERENCES users(user_id) ON DELETE RESTRICT | The account of the host who made the game. |
| `join_pin` | character varying(6) | no |  | ; UNIQUE (game_sessions_join_pin_key) | The 6-digit code players type to join. It is unique. |
| `status` | character varying(10) | no | `'LOBBY'` | ; CHECK (ck_game_sessions_status_valid) | LOBBY while players join, RUNNING while questions are asked, CLOSED when the game is over. |
| `current_position` | integer | no | `0` |  | Which question is live now. 0 in the lobby and 1 for the first question. |
| `q_started_at` | timestamp with time zone | yes |  |  | Left over from the first design. The API does not use it. The clock is question_started_at. |
| `roll_pending` | boolean | no | `false` |  | Reserved for the postponed dice mechanic. No endpoint uses it. |
| `roll_deadline` | timestamp with time zone | yes |  |  | Reserved for the postponed dice mechanic. No endpoint uses it. |
| `last_die` | smallint | yes |  | CHECK (ck_game_sessions_last_die_1_to_6) | Reserved for the postponed dice mechanic. When set, it must be 1 to 6. |
| `last_event` | character varying(200) | yes |  |  | Reserved for a text about the last game event. No endpoint uses it. |
| `winner_nickname` | character varying(24) | yes |  |  | Reserved for the postponed dice mechanic. No endpoint uses it. |
| `created_at` | timestamp with time zone | no | `now()` |  | When the game was created. |
| `started_at` | timestamp with time zone | yes |  |  | When the host started the game (RUNNING). |
| `ended_at` | timestamp with time zone | yes |  |  | When the host closed the game. The Hub reads games by this time. |
| `question_started_at` | timestamp with time zone | yes |  |  | The server clock for the live question. Every answer is timed against it. |

### `players`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `player_id` | integer | no | auto number | ; PK | Unique number of the seat. |
| `session_id` | integer | no |  | UNIQUE (uq_players_session_user); UNIQUE (uq_players_session_nickname); UNIQUE (uq_players_session_color); ; FK REFERENCES game_sessions(session_id) ON DELETE CASCADE | The game this seat belongs to. |
| `user_id` | integer | yes |  | UNIQUE (uq_players_session_user); FK REFERENCES users(user_id) ON DELETE RESTRICT | The account that owns the seat. Empty for a bot seat. One account has one seat per game. |
| `nickname` | character varying(24) | no |  | UNIQUE (uq_players_session_nickname);  | The name shown in the game, 2 to 24 characters, unique inside the game. |
| `color` | character varying(6) | no |  | UNIQUE (uq_players_session_color); CHECK (ck_players_color_valid);  | Red, Green, Yellow or Blue. Each color is used once per game. |
| `score` | integer | no | `0` | CHECK (ck_players_score_not_negative);  | Points earned so far. It can never be negative. |
| `token_1_pos` | smallint | no | `0` | CHECK (ck_players_token_1_0_to_28);  | Reserved for the postponed dice mechanic: place of the first token, 0 to 28. |
| `token_2_pos` | smallint | no | `0` | CHECK (ck_players_token_2_0_to_28);  | Reserved for the postponed dice mechanic: place of the second token, 0 to 28. |
| `is_bot` | boolean | no | `false` |  | True if a bot holds the seat. The Hub counts a player as completed when this is false. |
| `joined_at` | timestamp with time zone | no | `now()` |  | When the player took the seat. |
| `last_seen_at` | timestamp with time zone | yes |  |  | The last time the player joined or rejoined. |

### `question_sets`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `set_id` | integer | no | auto number | ; PK | Unique number of the question set. |
| `host_id` | integer | no |  | ; FK REFERENCES users(user_id) ON DELETE RESTRICT | The account of the host who owns the set. |
| `title` | character varying(100) | no |  |  | The name of the set, 3 to 100 characters. |
| `category` | character varying(40) | no | `'General'` |  | The subject of the set, shown with its questions. It is General if the host gives none. |
| `description` | text | yes |  |  | An optional longer text about the set. |
| `created_at` | timestamp with time zone | no | `now()` |  | When the set was created. |
| `cover` | character varying(120) | yes |  |  | The file name of the cover picture, chosen by the server. Empty if there is no picture. |

### `questions`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `question_id` | integer | no | auto number | ; PK | Unique number of the question. |
| `set_id` | integer | no |  | ; FK REFERENCES question_sets(set_id) ON DELETE CASCADE; UNIQUE (uq_questions_set_position) | The set this question belongs to. |
| `question_text` | text | no |  |  | The question shown to players. |
| `time_limit_sec` | integer | no | `15` | ; CHECK (ck_questions_time_limit_5_to_60) | Seconds players have to answer, from 5 to 60. The score depends on it. |
| `position` | integer | no |  | ; UNIQUE (uq_questions_set_position); CHECK (ck_questions_position_positive) | The order of the question in its set, 1 for the first. The server sets it and it is unique inside the set. |

### `users`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `user_id` | integer | no | auto number | ; PK | Unique number of the account. |
| `school_id` | character varying(20) | no |  | ; UNIQUE (users_school_id_key) | The school ID used to log in, like 2099-0001. It is unique. |
| `full_name` | character varying(100) | no |  |  | The full name of the person. |
| `email` | character varying(120) | no |  | ; UNIQUE (users_email_key) | The email of the person. It is unique. |
| `role` | character varying(10) | no | `'PLAYER'` | ; CHECK (ck_users_role_valid) | PLAYER, HOST or ADMIN. A new account is always PLAYER. |
| `created_at` | timestamp with time zone | no | `now()` |  | When the account was created. |
| `password_hash` | character varying(60) | yes |  |  | The bcrypt hash of the password, 60 characters. It is never returned by the API. |

