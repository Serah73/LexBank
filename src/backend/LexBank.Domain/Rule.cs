using System.Globalization;
using System.Text;

namespace LexBank.Domain;

public record Rule(string Pattern, Category Category, AmountSign Sign = AmountSign.Any, int Priority = 0)
{
    public const int MaxPatternLength = 100;

    // A priority has four digits: the first is its type (1 = created by a user) and the rest its number inside the type.
    private const int FirstUserPriority = 1999;
    private const int LowestUserPriority = 1000;

    public int Id { get; init; }

    // The newest user rule has the lowest number, so it wins over the older ones.
    public static int NextUserPriority(IEnumerable<Rule> rules)
    {
        var userPriorities = rules.Select(r => r.Priority).Where(p => p is >= LowestUserPriority and <= FirstUserPriority).ToList();
        var next = userPriorities.Count == 0 ? FirstUserPriority : userPriorities.Min() - 1;
        return next >= LowestUserPriority ? next : throw new RuleLimitReachedException();
    }

    // A pattern needs a letter or a digit, has a maximum length and allows at most one "*" at each end.
    public static bool IsValidPattern(string pattern) =>
        !string.IsNullOrWhiteSpace(pattern)
        && pattern.Length <= MaxPatternLength
        && pattern.Any(char.IsLetterOrDigit)
        && !pattern.StartsWith("**")
        && !pattern.EndsWith("**");

    // "Uncategorized" is the absence of a rule.
    public static bool CanAssign(Category category) => category != Category.Uncategorized;

    // How texts are compared, by the engine and between patterns: case and accents are ignored.
    public static string Normalize(string text)
    {
        var withoutAccents = text.Normalize(NormalizationForm.FormD)
            .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark);
        return new string(withoutAccents.ToArray()).ToLowerInvariant();
    }

    // Two patterns that the engine cannot tell apart.
    public bool HasPattern(string pattern) => Normalize(Pattern) == Normalize(pattern);

    public bool AcceptsAmount(decimal amount) => Sign switch
    {
        AmountSign.Expense => amount < 0,
        AmountSign.Income => amount > 0,
        _ => true,
    };
}
