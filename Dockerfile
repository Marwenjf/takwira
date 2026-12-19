FROM node:24-bookworm-slim AS web
WORKDIR /src/Web
COPY Web/package*.json ./
RUN npm ci
COPY public/ /src/public/
COPY Web/ ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props .
COPY Domain/ Domain/
COPY Application/ Application/
COPY Infrastructure/ Infrastructure/
COPY Api/ Api/
COPY --from=web /src/Api/wwwroot/ Api/wwwroot/
RUN dotnet publish Api/Takwira.Api.csproj -c Release -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .
RUN mkdir /data && chown app:app /data
ENV DataDirectory=/data ASPNETCORE_HTTP_PORTS=8080
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "Takwira.Api.dll"]
