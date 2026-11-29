using LexBank.Domain;

namespace LexBank.Application;

// ChangedIds are the transactions whose category changed: Changed is how many they are.
public record ApplyRulesResult(int Changed, IReadOnlyList<int> ChangedIds, Accuracy Accuracy);
