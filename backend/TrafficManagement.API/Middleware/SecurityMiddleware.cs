namespace TrafficManagement.API.Middleware
{
    public static class SecurityMiddleware
    {
        // The browser may load code only from this site, and may contact only the
        // map, search and route services that the app uses. If you change
        // VITE_SEARCH_URL or VITE_ROUTE_URL, add the new address here.
        private const string ContentPolicy =
            "default-src 'self'; " +
            "img-src 'self' data: https://*.tile.openstreetmap.org; " +
            "connect-src 'self' https://nominatim.openstreetmap.org https://router.project-osrm.org; " +
            "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

        public static void UseSecurityChecks(this WebApplication app)
        {
            app.Use(async (context, next) =>
            {
                var headers = context.Response.Headers;
                headers.ContentSecurityPolicy = ContentPolicy;
                headers.XContentTypeOptions = "nosniff";
                headers.XFrameOptions = "DENY";
                // OpenStreetMap needs to know which site asks for map images
                headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
                headers["Permissions-Policy"] = "geolocation=(self), camera=(), microphone=()";

                if (context.Request.Path.StartsWithSegments("/api"))
                {
                    headers.CacheControl = "no-store";

                    // Other websites must not be able to change data with a visitor's login
                    var site = context.Request.Headers["Sec-Fetch-Site"].ToString();
                    if (!HttpMethods.IsGet(context.Request.Method) &&
                        site is not ("" or "same-origin" or "none"))
                    {
                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        return;
                    }
                }

                await next();
            });
        }
    }
}
