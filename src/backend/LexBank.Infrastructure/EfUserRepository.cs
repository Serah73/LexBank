using LexBank.Application;
using LexBank.Domain;
using Microsoft.EntityFrameworkCore;

namespace LexBank.Infrastructure;

public class EfUserRepository(LexBankDbContext context) : IUserRepository
{
    // The names of the charts chosen, separated by commas: an empty text is a choice of none, null is no choice yet.
    internal const string DashboardChartsColumn = "DashboardCharts";

    public async Task AddAsync(User user)
    {
        context.Set<User>().Add(user);
        await context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(string email) =>
        await context.Set<User>().AnyAsync(u => u.Email == email);

    public async Task<User?> FindByEmailAsync(string email) =>
        await context.Set<User>().FirstOrDefaultAsync(u => u.Email == email);

    public async Task<Chart[]?> FindDashboardChartsAsync(string email)
    {
        var stored = await context.Set<User>().Where(u => u.Email == email)
            .Select(u => EF.Property<string?>(u, DashboardChartsColumn)).SingleAsync();
        return stored?.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(Enum.Parse<Chart>).ToArray();
    }

    public async Task SaveDashboardChartsAsync(string email, Chart[] charts) =>
        await context.Set<User>().Where(u => u.Email == email)
            .ExecuteUpdateAsync(s => s.SetProperty(u => EF.Property<string?>(u, DashboardChartsColumn), string.Join(',', charts)));
}
