using LexBank.Domain;

namespace LexBank.Application;

public class ChooseDashboardCharts(IUserRepository repository)
{
    public async Task<Chart[]> ExecuteAsync(string email, IEnumerable<Chart> charts)
    {
        var chosen = charts.Distinct().Order().ToArray();
        await repository.SaveDashboardChartsAsync(email, chosen);
        return chosen;
    }
}
