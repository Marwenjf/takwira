using Takwira.Domain;
using Xunit;

namespace Takwira.Tests;

public sealed class TeamRequestTests
{
    [Theory]
    [InlineData(5)]
    [InlineData(6)]
    [InlineData(7)]
    [InlineData(8)]
    [InlineData(11)]
    public void TeamSizeAlwaysIncludesTheOrganizer(int size)
    {
        var team = new TeamRequest(size, 0, false);
        team.CheckOpening(1);
        team.CheckOpening(size - 1);
        Assert.Throws<RuleException>(() => team.CheckOpening(0));
        Assert.Throws<RuleException>(() => team.CheckOpening(size));
    }

    [Fact]
    public void AFullTeamAllowsAReplacementUntilClosed()
    {
        var request = new TeamRequest(7, 2, false);
        Assert.Equal(Failure.Conflict, Assert.Throws<RuleException>(() => request.CheckJoining(2)).Reason);
        request.CheckJoining(1);
        request.CheckClosing();
        var closed = request with { Closed = true };
        Assert.Throws<RuleException>(() => closed.CheckJoining(1));
        Assert.Throws<RuleException>(() => closed.CheckOpening(1));
        Assert.Throws<RuleException>(() => closed.CheckClosing());
    }
}
