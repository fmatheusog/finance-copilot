# Design of the web app

## Direction: a working paper

Auditors write their conclusions on working papers: each number carries a small code that leads to the page with its evidence. Finance Copilot makes the same promise, so the interface borrows the same form. An answer is a printed sheet, not a conversation.

Three things carry the identity:

- **The highlighter.** Yellow means one thing in the whole interface: this number leads to its query. It appears in the text, and in the result when the number is opened. Nothing else is yellow, except the promise in the title and the example that proves it.
- **The code.** Each query has a code, `r1`, `r2` and so on. The same code is beside the number, in the list of steps and at the top of the result.
- **The continuous paper.** The sheet has the holes and the pale green bars of accounting printouts. The bars have a job: they guide the eye along the rows of steps and tables.

## Tokens

They are in [`apps/web/src/styles/index.css`](../apps/web/src/styles/index.css). The default colors and sizes of Tailwind are removed, so only these exist.

| Token | Light | Dark | Use |
|---|---|---|---|
| `desk` | `#dfe9e2` | `#0b1210` | Page, behind the sheet |
| `sheet` | `#fcfdfb` | `#141e1a` | Paper |
| `bar` | `#e7f1e9` | `#1c2a25` | Alternate rows |
| `tab` | `#e7f1e9` | `#101916` | Stores behind the selected one |
| `ink` | `#12211b` | `#e7efea` | Text |
| `ink-soft` | `#475950` | `#a6b7ae` | Secondary text |
| `control` | `#6b7d74` | `#74877e` | Borders of fields and buttons |
| `pine` | `#0b5c44` | `#7ed3ae` | Actions, focus and data |
| `prior` | `#82978c` | `#667a70` | First period of a comparison |
| `mark` | `#ffe45e` | `#6a5a0e` | Numbers that lead to a query |
| `alert` | `#a32d1b` | `#ffa08a` | Failures |

The lowest contrast of text is 5.7:1 in the light theme and 5.8:1 in the dark one, where AA asks for 4.5:1. Borders of controls have at least 3.5:1, where it asks for 3:1. Green and red never mean good and bad: a rise in refunds is not good news, and the direction of a change is always written.

Spacing uses the 4 px scale of Tailwind. Paper has square corners; only controls are slightly rounded.

## Typography

- **Archivo** for everything that is read. Its width varies from 62% to 125%, so one file covers the wide title, the text and the condensed labels that printed forms use to fit long names.
- **Commit Mono** for codes and SQL only. Numbers in tables use the tabular figures of Archivo.

Both have the SIL Open Font License and come from npm, so the page makes no request to another site.

## Layout

| Width | Layout |
|---|---|
| 360 px | One column: question, steps, text, results. The sheet has no holes |
| 768 px | The question and the samples are side by side |
| 1440 px | The text stays in place on the left while the results scroll on the right, so a number and its evidence are on screen together. A text taller than the window scrolls inside its own column |

The first screen says what the product is and shows it: a real number beside a part of its query. On large screens this example is next to the title, and on the others it is in the reading guide, so that on a phone the questions come first. The date that the data treats as today takes one line for the same reason.

The stores are tabs on top of the desk, like dividers in a folder: everything below belongs to one store, and there is never a doubt about which. The selected one has the color of the paper and a green edge, which also stays in high contrast.

Selecting a number opens the query inside its own result, and not in a window over the page. The reader sees the number in the text, the chart and the SQL as parts of one document, and a link leads back to the same place in the text.

While an answer is running, the sheet is as tall as the window. When it ends, the sheet shrinks to what it says, and the page keeps its length, so that nothing moves under the eyes of the reader. It ends with a way to the next question, because the field is far above.

A failure that can end by itself has a button to repeat the question. The others, such as the end of the quota, say what still works.

The steps come before the text because they happen first. The space for the text is reserved, with a line that says why it is not there yet.

## Motion

Only what is working moves: the sign of a query that is running. There is no animation when the system asks for less motion, and no text that appears letter by letter, because the text only exists after its numbers are checked.

## Charts

Charts are HTML and a little SVG, without a library. There are two forms: bars for categories and comparisons, and a line for time. Every chart has a table with the same values. The value of a bar is written beside it, and the value of a line follows the pointer or the arrow keys.

One color shows the data. In a comparison, the first period is gray and the second is green, so the current one stands out without assigning a color to each category.

The interface never calculates. It shows only the values that the tools returned.

## Rejected

- **A chat with bubbles.** It promises a memory that does not exist, and hides the evidence in the history.
- **Evidence in a window or side panel.** It covers the text that the reader is checking.
- **A dashboard of cards.** It suggests that the numbers are always there, when each one answers a question.
- **Green for up and red for down.** See above.
- **A charting library.** Two simple forms do not pay for its size, and its accessibility would have to be written anyway.
- **An example with blank spaces.** The first version avoided numbers, to not show a result that no run produced. It also showed nothing. The example now is the answer of a sample.
- **Cream paper and a serif font.** It says "old document", but not accounting, and many products already look like that.
