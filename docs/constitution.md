# Bad UI constitution

Bad UI makes ordinary tasks absurdly difficult for fun. Someone entering a
phone number might have to turn a rotary dial. The application should still
receive the exact number they dialed.

## What success means

- Build playful controls that people can actually use to complete a task.
- Build a professional portfolio that shows working software, engineering
  decisions and their trade-offs.
- Learn to direct AI through the full development cycle, explore browser
  technologies and gain experience publishing libraries.

We develop in public. Adoption, popularity and recruiting contributors are
outside the project's goals. Judge progress by what works and what we learn.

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

## Budget

The current budget is **$0 in additional spending**. Use existing tools and
free services within their free limits. Do not buy a domain, start a paid
subscription, enable automatic overages or use a trial that converts to billing.
If a free quota runs out, pause that operation or switch to a free alternative.
Only the maintainer can initiate a change to this budget.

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
