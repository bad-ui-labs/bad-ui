# Bad UI

**Bad UX. Good DX.**

Bad UI is an experimental library of deliberately inconvenient UI components.
Imagine entering a phone number with a rotary dial. Every digit takes effort,
but the form still receives the right value, reports validation errors and
resets when asked. That's the design challenge.

The rotary dial is an example. We haven't selected the first component yet.

## Project status

We're setting up the [development workspace](https://github.com/bad-ui-labs/bad-ui/milestone/1).
There are no published packages or runnable demos yet. Angular is the first
target. The [roadmap](ROADMAP.md) separates current work from future ideas.

## Local setup

With Git and nvm installed, run the following from a parent directory.

```sh
git clone https://github.com/bad-ui-labs/bad-ui.git
cd bad-ui
nvm install
node --version
```

The Node.js version should match [.nvmrc](.nvmrc). Dependency installation,
build and test commands will follow the [Nx setup](https://github.com/bad-ui-labs/bad-ui/issues/5).

## Contributing

Start with [AGENTS.md](AGENTS.md) for development conventions, verification
and the pull request workflow.
Check the [architecture decisions](docs/decisions/README.md) before proposing
a change, then pick an [open issue](https://github.com/bad-ui-labs/bad-ui/issues).
