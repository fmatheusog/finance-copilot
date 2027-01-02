# 0009: The store lives in a signed session cookie

**Status:** Accepted

## Context

The store must not be something the model can choose. The first version has no accounts, so the visitor chooses a store on screen.

## Decision

- `POST /api/v1/session` receives the store, checks it against the list of stores and sets a signed cookie that scripts cannot read (`HttpOnly`, `SameSite=Strict`).
- Requests with questions never contain a store. The API reads it from the cookie once and passes it to the query helper, outside anything the model can influence.
- The first event of each answer states the store. If it is not the one on screen, which can happen with two open tabs, the page switches to the right one and says so.

## Alternatives

- **Store in each request:** simpler, but hides the point where a real product would use the authenticated user, and invites passing it around as an ordinary parameter.
- **Full login:** realistic, but adds a barrier for visitors and a lot of code unrelated to the main challenge.

## Consequences

- This simulates a login and is not one. Any visitor can choose any store, which is acceptable only because the data is fictional.
- Replacing it with real authentication would change this endpoint and nothing behind it.
