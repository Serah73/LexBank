using LexBank.Domain;

namespace LexBank.Infrastructure;

// A predefined rule that a user no longer uses, linked to the own rule that took its place.
public class DisabledRule
{
    public int UserId { get; init; }

    public int RuleId { get; init; }

    public int ReplacementId { get; init; }

    public Rule? Replacement { get; init; }
}
