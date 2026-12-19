using Dapper;
using Microsoft.Data.Sqlite;
using Takwira.Application;
using Takwira.Domain;

namespace Takwira.Infrastructure;

public sealed class Database : IUnitOfWork, IDisposable
{
    private readonly SqliteConnection connection;
    private SqliteTransaction? transaction;

    public Database(string filename)
    {
        connection = new SqliteConnection(new SqliteConnectionStringBuilder
        {
            DataSource = filename, ForeignKeys = true, DefaultTimeout = 5
        }.ToString());
        connection.Open();
    }

    public T Write<T>(Func<T> operation)
    {
        using var scope = connection.BeginTransaction(deferred: false);
        transaction = scope;
        try
        {
            var result = operation();
            scope.Commit();
            return result;
        }
        finally { transaction = null; }
    }

    public List<T> All<T>(string sql, object? args = null) => connection.Query<T>(sql, args, transaction).AsList();
    public T? One<T>(string sql, object? args = null) => connection.QuerySingleOrDefault<T>(sql, args, transaction);
    public int Execute(string sql, object? args = null) => connection.Execute(sql, args, transaction);
    public long Insert(string sql, object args) =>
        connection.ExecuteScalar<long>(sql + "; SELECT last_insert_rowid();", args, transaction);

    public static RuleException Missing() => new("Élément introuvable.", Failure.Missing);
    public void Dispose() => connection.Dispose();
}
