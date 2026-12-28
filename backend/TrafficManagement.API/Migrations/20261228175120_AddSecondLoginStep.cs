using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TrafficManagement.API.Migrations;

/// <inheritdoc />
public partial class _20261228175120_AddSecondLoginStep : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "TwoFactorKey",
            table: "Users",
            type: "nvarchar(32)",
            maxLength: 32,
            nullable: true);

        migrationBuilder.AddColumn<long>(
            name: "TwoFactorLastStep",
            table: "Users",
            type: "bigint",
            nullable: false,
            defaultValue: 0L);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "TwoFactorKey",
            table: "Users");

        migrationBuilder.DropColumn(
            name: "TwoFactorLastStep",
            table: "Users");
    }
}
