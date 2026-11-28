namespace LexBank.Domain;

// The amount is always positive: the list that holds it says whether it was spent or gained.
public record CategoryShare(Category Category, decimal Amount);
