# ADR-0010: Rules per user

- Status: Accepted; the part about categories is superseded by [ADR-0011](0011-categories-per-user.md)
- Date: 2026-11-29

## Context

- Categories and rules were common to all users, so a rule created by one user, or a change to a seeded rule, changed how the transactions of everybody were classified.
- The seeded rules are a useful starting point that every user should keep receiving.
- A user who has changed a seeded rule should be able to get it back later, choosing which ones to restore.

## Decision

- **Ownership:** a rule is either predefined (seeded, without an owner) or owned by one user. A user sees and applies their own rules and the predefined ones they have not disabled. Categories stay common to all users.
- **Predefined rules are never modified** by the application. Changing the category of one creates a copy owned by the user, with the new category and the priority of a new user rule, and disables the predefined rule for that user only. A copy is only created when something actually changes: asking for the current category changes nothing.
- **Disabled rules:** the table `DisabledRule` holds, for each user, the predefined rules they have disabled, each one linked to the copy that took its place. Restoring a rule (not implemented yet) means removing that row; what happens then to the copy is still to be decided.
- **Own rules** are changed in place.
- **Priorities and duplicates** are computed over the rules that apply to the user, so two users can have rules with the same pattern and sign.

## Alternatives considered

1. **Modify the predefined rule for everybody.** The previous behavior. Rejected because one user's choice changed the classification of the others.
2. **Copy every seeded rule to each user.** Simple to query and to edit, but rejected because it multiplies the rows, and later changes to the seeded rules would not reach existing users.
3. **Deduce which predefined rule is replaced from the pattern and the sign of the user rule,** without storing it. Rejected because editing the pattern of the copy would silently enable the predefined rule again.
4. **Store on the copy the id of the rule it replaces,** without a separate table. Rejected because the disabled state would depend on the copy: enabling the predefined rule again would mean erasing the link or the copy.

## Consequences

- **Positive:** a user's changes never affect other users; the predefined rules stay available to be restored, one by one.
- **Positive:** changing a predefined rule does not change by itself the accuracy of any transaction: stored transactions keep pointing to the untouched rule until the rules are applied again.
- **Negative:** every query on rules depends on the user, and updating a rule must keep its owner, since a rule without one is predefined.
- Changing the category of an own rule still changes the accuracy of the transactions linked to it before the rules are applied again.
