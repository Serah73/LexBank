using LexBank.Domain;
using Microsoft.EntityFrameworkCore;

namespace LexBank.Infrastructure;

public class LexBankDbContext(DbContextOptions<LexBankDbContext> options) : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Transaction>(transaction =>
        {
            transaction.HasKey(t => t.Id);
            transaction.Property(t => t.Amount).HasPrecision(18, 2);
            transaction.Property(t => t.Balance).HasPrecision(18, 2);
            transaction.Property(t => t.Bank).HasConversion<string>().HasMaxLength(20);
            transaction.Property(t => t.Category).HasConversion<string>().HasMaxLength(30);
            transaction.Property<int>("UserId");
            transaction.HasOne<User>().WithMany().HasForeignKey("UserId").IsRequired();
            transaction.HasOne(t => t.Rule).WithMany().HasForeignKey("RuleId");
        });

        modelBuilder.Entity<Rule>(rule =>
        {
            rule.HasKey(r => r.Id);
            rule.Property(r => r.Pattern).HasMaxLength(Rule.MaxPatternLength);
            rule.Property(r => r.Category).HasConversion<string>().HasMaxLength(30);
            rule.Property(r => r.Sign).HasConversion<string>().HasMaxLength(10);
            // A rule without a user is predefined: it is seeded and shared by everybody.
            rule.Property<int?>("UserId");
            // Never cleared on delete: a rule that lost its user would become predefined.
            rule.HasOne<User>().WithMany().HasForeignKey("UserId").OnDelete(DeleteBehavior.Restrict);
            rule.HasData(InitialRules.All.Select(r => new { r.Id, r.Rule.Pattern, r.Rule.Category, r.Rule.Sign, r.Rule.Priority }));
        });

        modelBuilder.Entity<DisabledRule>(disabled =>
        {
            disabled.HasKey(d => new { d.UserId, d.RuleId });
            disabled.HasOne<User>().WithMany().HasForeignKey(d => d.UserId);
            // SQL Server does not accept several cascade paths to the same table.
            disabled.HasOne<Rule>().WithMany().HasForeignKey(d => d.RuleId).OnDelete(DeleteBehavior.Restrict);
            disabled.HasOne(d => d.Replacement).WithMany().HasForeignKey(d => d.ReplacementId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<User>(user =>
        {
            user.ToTable("Users");
            user.Property<int>("Id");
            user.HasKey("Id");
            user.Property(u => u.Email).HasMaxLength(256);
            user.HasIndex(u => u.Email).IsUnique();
            user.Property<string?>(EfUserRepository.DashboardChartsColumn).HasMaxLength(200);
        });
    }
}
