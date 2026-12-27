# 0002 · Start with Angular and strict TypeScript

**Status** — Superseded by [ADR-0003](0003-component-architecture.md)

The implementation order changed. Strict TypeScript remains required.

## Context

An unusual input still has to cooperate with its host form. A reset must clear
the displayed value, and a disabled control must stop accepting input.

## Decision

Build the first component in Angular using strict TypeScript and native Angular
forms integration. Keep framework bindings in Angular. Extract independent
logic when a concrete behavior benefits from separate testing or reuse.

## Alternatives and consequences

Designing a shared API for several frameworks upfront would require assumptions
about consumers we haven't built. Starting with one integration lets us test
the behavior sooner. A second integration may require refactoring. We have
not committed to a separate core package or a particular component API.
