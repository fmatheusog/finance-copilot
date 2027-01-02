# 0007: One recording format for replay and for the demo

**Status:** Accepted

## Context

Recorded answers have two uses. CI needs them to test the code around the model without calling it. The public demo needs them because it has no API. If each had its own files, the demo could show something the system no longer does.

## Decision

Record once and use the recording at two points:

- **Model turns.** A live run stores what the model returned at each turn. The recorded provider plays them back, so the real agent, catalog and database run again. Replay tests and the sample questions of the local system use this.
- **Events.** An export command replays those turns through the real agent and saves the events that the API would stream. The static demo plays these files.

The web app has one function to ask a question, with two implementations: one calls the API and one reads the exported files.

CI exports the events again and fails if they differ from the committed ones. To make that possible, the export uses fixed identifiers, leaves out durations and sorts rows.

Each recording stores the model, the date, and the live report with its score, whose name has the fingerprint of the run. Only questions from the evaluation set are recorded, and only an allowed list of fields is written. Only answers that passed the evaluation are used as samples or published.

## Alternatives

- **Hand-written demo answers:** easy, but would present something the assistant never said.
- **Recorded HTTP traffic:** captures everything, including headers with the key, and breaks with any SDK change.
- **Database in the browser:** the demo could run real queries, but with a large download and still without a model.

## Consequences

- The demo cannot drift from the code without CI noticing.
- Changing a tool result changes the events, so they must be exported again in the same pull request.
- Tests also need model responses that a well-behaved model would never give, such as an invented metric. Those are written by hand inside the tests of the agent, and never published in the demo.
