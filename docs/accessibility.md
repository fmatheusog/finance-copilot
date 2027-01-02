# Accessibility

The target is WCAG 2.2 level AA (requirement Q7).

## Automated checks

CI fails when axe finds a problem, in two places:

- **Component tests** check each state, including the ones that are hard to cause in a real system, such as a discarded text.
- **Browser tests** check the whole page with its real colors, in the light and dark themes, for the local system and for the public demo. They also use the page with only the keyboard, and check that nothing needs scrolling to the side at 320 px.

A tool finds only part of the problems. The review below covers what it does not see.

## Review beyond the tools

Done on January 2, 2027, in Chromium 161, on an answer with three comparisons: a script drove the page, and the order of the focus, the accessibility tree, the announcements and the captures were read one by one.

| Check | Result |
|---|---|
| Order of the focus | Follows the reading order. A new question takes the focus to its title, and "Back to the text" returns to the number that was selected |
| Names and structure | Each query is a region with a title. A number is read with its code and what it does: "R$14,274.35, r1, see the query" |
| Announcements | The question, each finished query and the end of the answer are announced. Problems appear in regions that were already on the page |
| Charts | Bars are a list with the name, the value of each period and the change as text. Every chart has a table |
| Size of controls | No button, tab or field is smaller than 24 px. Links inside a sentence are the exception that WCAG allows |
| Zoom of 200% | Nothing is cut |
| Text at 200% | The date and a long comparison originally overflowed. The date wraps, and the answer columns, query rows and tabs reflow. A Chromium test now checks the full comparison at 360 px with 200% root font size. |
| Text spacing of WCAG 1.4.12 | Nothing is cut |
| Windows high contrast | The bar fills originally disappeared. They now use the system colors, and the Chromium test checks the fills with forced colors active. |
| Reduced motion | The animations stop |

## Limits

- No screen reader was used. The names, the structure and the announcements were read in the accessibility tree of the browser, which is what a screen reader receives, but not how each one reads it.
- Only Chromium was tested.
- The interface text was not reviewed by people with disabilities.
