# 0010: The model refers to numbers instead of writing them

**Status:** Accepted

## Context

Every number in an answer must come from a query. The first idea was to find the numbers in the final text and look for them in the results. That means understanding "1,234.50", "1.234,50", "1.2 million" and "March 2026" in two languages, and deciding how much rounding to accept.

## Decision

- Each value returned by a tool has a reference, such as `r1.total` or `r1.pix.change`.
- In the final text the model writes references between double brackets: `Revenue had [[r1.total.change]]`, which becomes "Revenue had a decrease of R$10.00 (5.0%)". The same applies to periods: `[[r1.period]]`. The dates covered by the dataset have a permanent reference, `[[dataset.range]]`.
- The application replaces each reference with the formatted value, in the language of the question, linked to its query.
- The rule covers everything the visitor reads, including the interpretation of the question. An unknown reference, or any digit outside a reference, fails the check, even if the digit came from the question: "yes, 5 million" would otherwise confirm an invented value. The model gets one chance to correct the text. If it fails again, the text is discarded and only the data is shown.

## Alternatives

- **Copy formatted values and compare the text:** needs no syntax, and was also considered in review. It accepts a correct number taken from the wrong row when two rows have equal values, and cannot tell which query a number belongs to.
- **Parse numbers with a tolerance:** accepts invented numbers that happen to be close.
- **Fixed sentence templates:** always correct, but loses the reason to use a language model.

## Consequences

- The link between a number and its query exists by construction.
- Formatting for each language is done by the application, not by the model.
- The check has limits: the model can refer to the wrong cell, write a number in words or say "rose" for a fall. The evaluation compares the references used with the expected ones, and the interface says "numbers checked", not "answer verified".
- A correct number can still be in a sentence about something else. Two cases found in live runs are refused like an invented number: naming a segment that no query was about, and writing a value in the place of a name.
- The model may have trouble with the syntax. The evaluation reports how often the correction was needed.
