// Every test class creates its own database: running many at once starves SQL Server (connection timeouts in CI).
[assembly: CollectionBehavior(MaxParallelThreads = 2)]
