# Bad UI constitution

Bad UI makes ordinary tasks absurdly difficult for fun. Someone entering a
phone number might have to turn a rotary dial. The application should still
receive the exact number they dialed.

## Effort and chance

By default, every valid result must be within the user's control. An elastic
slider can take practice to master. A phone input that makes someone roll
random digits until a seven appears leaves them waiting for luck.
Give people a way to deliberately select that seven.

Build and verify controls with achievable outcomes first. Later, we may
experiment with deliberately uncertain or impossible challenges. For example,
a playful CAPTCHA could have a configurable chance of dodging the pointer.
Make such behavior explicit and opt-in. It must never surprise someone using
a standard control.

## Principles

1. **Keep the joke in the interaction.** A deliberately slow dial is a design
   choice. Losing a digit, ignoring a reset or trapping focus is a defect.
2. **Keep integration predictable.** Give developers typed APIs, documented
   behavior and form controls that respect the host application's state.
3. **Build for a concrete need.** Try an interaction before designing shared
   abstractions. Use a focused experiment to resolve uncertainty. Explain
   what each dependency, adapter or public package contributes.
4. **Make decisions traceable.** Record meaningful alternatives, evidence and
   consequences in [architecture decisions](decisions/README.md). Keep
   experimental results separate from promises about supported features.

## Accessibility and adaptability

Aim for full accessibility across devices and platforms. Preserve the playful
challenge while adapting the interaction to keyboard, touch, pointer and
assistive technology. For example, let someone turn a dial with arrow keys
and hear the selected digit through a screen reader. Respect reduced motion
preferences and keep controls usable as the viewport and text size change.

## Who decides and who implements

The maintainer owns product direction, architecture, public APIs and release
approval. AI handles implementation, configuration, testing and documentation.
It explains significant trade-offs, challenges questionable assumptions and
reports failures. Before executing commands or scripts, it explains their
purpose and shows them in full with secrets protected. It reports results
afterwards. See [AGENTS.md](../AGENTS.md) for the working procedure.

Apply these principles through the [baseline requirements](requirements.md).
If a proposal conflicts with a principle, identify the conflict for the
maintainer before changing the principle or adopting the proposal.
