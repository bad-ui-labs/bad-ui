# Bad UI

**Bad UX. Good DX.**

The UI library nobody asked for.

Bad UI is an experimental component library that makes ordinary tasks
delightfully difficult. Why type your birthday when you could move a planet?

## Component ideas

| Component             | How it works                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| Slingshot Slider      | Pull the thumb back and let it fly. Aim for the right value after the bounce.                   |
| Orbital Date Picker   | Drag Earth around the Sun to pick a date. Missed your birthday? You can always go around again. |
| Rotary Phone Input    | Dial one digit at a time. Wait for the dial to return before entering the next one.             |
| Slot Machine Password | Spin the reels, lock the characters you got right and try your luck with the rest.              |

## What makes the DX good?

The person filling out the form has to dial every digit. The developer
should be able to read the result from a regular HTML form.

That's the design rule for every component. The form gets the correct value,
validation works as expected, and a reset clears the input. Nobody should
have to write a custom validator for the orbit of the Earth.

Try the [Slingshot Slider local example](libs/components/slingshot-slider.md).
The library is private and the other controls are concepts.
[Explore the roadmap](ROADMAP.md)
