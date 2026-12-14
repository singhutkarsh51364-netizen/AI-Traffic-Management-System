
using System.Net.Http.Json;
using System.Text.Json.Serialization;

namespace TrafficManagement.API.Services
{
    public class AccidentPredictionService
    {
        private readonly HttpClient _httpClient;

        public AccidentPredictionService(HttpClient httpClient)
        {
            _httpClient = httpClient;
        }

        public async Task<AccidentPredictionResponse?> PredictAccidentAsync(
            AccidentPredictionRequest request)
        {
            var response = await _httpClient.PostAsJsonAsync(
                "predict-accident",
                request
            );

            response.EnsureSuccessStatusCode();

            return await response.Content.ReadFromJsonAsync<AccidentPredictionResponse>();
        }
    }

    public class AccidentPredictionRequest
    {
        public int RoadId { get; set; }

        [JsonPropertyName("vehicle_count")]
        public int VehicleCount { get; set; }

        [JsonPropertyName("average_speed")]
        public double AverageSpeed { get; set; }

        [JsonPropertyName("weather")]
        public string Weather { get; set; } = string.Empty;

        [JsonPropertyName("light_condition")]
        public string LightCondition { get; set; } = string.Empty;

        [JsonPropertyName("road_type")]
        public string RoadType { get; set; } = string.Empty;

        [JsonPropertyName("number_of_lanes")]
        public int NumberOfLanes { get; set; }
    }

    public class AccidentPredictionResponse
    {
        [JsonPropertyName("prediction")]
        public string Prediction { get; set; } = string.Empty;

        [JsonPropertyName("model_probability")]
        public double ModelProbability { get; set; }

        [JsonPropertyName("model_version")]
        public string ModelVersion { get; set; } = string.Empty;
    }
}
