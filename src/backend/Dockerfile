# Build context: the repository root (needs global.json and LexBank.sln).
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /repo
COPY global.json ./
COPY src/backend/LexBank.Domain/LexBank.Domain.csproj src/backend/LexBank.Domain/
COPY src/backend/LexBank.Application/LexBank.Application.csproj src/backend/LexBank.Application/
COPY src/backend/LexBank.Infrastructure/LexBank.Infrastructure.csproj src/backend/LexBank.Infrastructure/
COPY src/backend/LexBank.Api/LexBank.Api.csproj src/backend/LexBank.Api/
RUN dotnet restore src/backend/LexBank.Api
COPY src/backend src/backend
RUN dotnet publish src/backend/LexBank.Api -c Release --no-restore -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
EXPOSE 8080
ENTRYPOINT ["dotnet", "LexBank.Api.dll"]
