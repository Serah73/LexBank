namespace LexBank.Domain;

public class RuleLimitReachedException() : Exception("The user cannot have more rules.");
