using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Hosting.WindowsServices;
using SecureGuard.Agent;

IHost host = Host.CreateDefaultBuilder(args)
    .UseWindowsService(options =>
    {
        options.ServiceName = "SecureGuardAgent";
    })
    .ConfigureServices((context, services) =>
    {
        services.Configure<AgentSettings>(context.Configuration.GetSection("Agent"));
        services.AddHttpClient("backend");
        services.AddHostedService<Worker>();
    })
    .Build();

await host.RunAsync();
