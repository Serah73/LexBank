using LexBank.Domain;

namespace LexBank.Application;

public interface IUserRepository
{
    Task AddAsync(User user);

    Task<bool> ExistsAsync(string email);

    Task<User?> FindByEmailAsync(string email);

    // Null until the user chooses.
    Task<Chart[]?> FindDashboardChartsAsync(string email);

    Task SaveDashboardChartsAsync(string email, Chart[] charts);
}
