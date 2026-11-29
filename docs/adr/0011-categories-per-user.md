# ADR-0011: Categories per user

- Status: Accepted
- Date: 2026-11-29

## Context

- Categories are common to all users and fixed: a user cannot add the categories that fit how their family spends.
- Since ADR-0010, rules are per user: the predefined ones are shared and never modified, and the ones a user creates are private. Categories should follow the same idea, so that a category one user creates does not appear to the others.

## Decision

- **Ownership:** a category is either predefined (shared by every user) or owned by one user. A user sees the predefined categories and their own.
- **Own categories** can be created, renamed and deleted only by their owner (story #25).
- **Predefined categories** are not changed by this decision. What a user can do with them is out of the scope of #25.

## Alternatives considered

1. **Keep the categories common to all users.** The previous criterion. Rejected because it does not let the classification fit each family.
2. **Categories created by a user become common to everybody.** Rejected because one user's categories would change what the others see, which ADR-0010 already ruled out for rules.

## Consequences

- **Positive:** each user can adapt the classification without affecting the others, consistent with the rules (ADR-0010).
- **Negative:** categories stop being a fixed enum, so the API, the JSON converter and the frontend translations of the category codes must handle categories that only exist for one user. To decide when #25 is refined, together with what happens to the rules and transactions of a deleted category.
