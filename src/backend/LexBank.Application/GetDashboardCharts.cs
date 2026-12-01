using LexBank.Domain;

namespace LexBank.Application;

public class GetDashboardCharts(IUserRepository repository)
{
    // What the dashboard shows until the user chooses.
    private static readonly Chart[] Default = [Chart.HistoryAmounts, Chart.HistoryCounts];

    public async Task<Chart[]> ExecuteAsync(string email) => await repository.FindDashboardChartsAsync(email) ?? Default;
}
