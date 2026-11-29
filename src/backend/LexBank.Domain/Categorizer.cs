using System.Text.RegularExpressions;

namespace LexBank.Domain;

public class Categorizer(IReadOnlyList<Rule> rules)
{
    public Categorization Categorize(string description, decimal amount)
    {
        var normalizedDescription = Rule.Normalize(description);
        var rule = rules.OrderBy(r => r.Priority)
            .FirstOrDefault(r => r.AcceptsAmount(amount) && Matches(normalizedDescription, Rule.Normalize(r.Pattern)));
        return rule is null ? new Categorization(Category.Uncategorized, null) : new Categorization(rule.Category, rule);
    }

    // A pattern matches whole words; a "*" at either end also accepts a longer word that starts or ends with it.
    private static bool Matches(string text, string pattern)
    {
        var word = pattern.Trim('*');
        var wordStart = pattern.StartsWith('*') ? string.Empty : @"(?<![\p{L}\p{N}])";
        var wordEnd = pattern.EndsWith('*') ? string.Empty : @"(?![\p{L}\p{N}])";
        return Regex.IsMatch(text, wordStart + Regex.Escape(word) + wordEnd);
    }
}
