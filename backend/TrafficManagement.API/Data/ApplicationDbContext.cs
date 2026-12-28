
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Models;

namespace TrafficManagement.API.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(
            DbContextOptions<ApplicationDbContext> options)
            : base(options)
        {
        }

        public DbSet<Road> Roads { get; set; }

        public DbSet<TrafficData> TrafficDataRecords { get; set; }

        public DbSet<Accident> Accidents { get; set; }

        public DbSet<Prediction> Predictions { get; set; }

        public DbSet<AccidentPlace> AccidentPlaces { get; set; }

        public DbSet<AppUser> Users { get; set; }
    }
}
