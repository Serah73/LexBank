using LexBank.Domain;

namespace LexBank.Application;

// The order is the user's: the dashboard shows the charts in it.
public class ChooseDashboardCharts(IUserRepository repository)
{
    public async Task<Chart[]> ExecuteAsync(string email, IEnumerable<Chart> charts)
    {
        var chosen = charts.Distinct().ToArray();
        await repository.SaveDashboardChartsAsync(email, chosen);
        return chosen;
    }
}
