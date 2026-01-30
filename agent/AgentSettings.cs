using System.Collections.Generic;

namespace SecureGuard.Agent;

public class AgentSettings
{
    public string BackendUrl { get; set; } = string.Empty;
    public string ApiKey { get; set; } = string.Empty;
    public string? DeviceId { get; set; }
    public string? CompanyId { get; set; }
    public int IntervalSeconds { get; set; } = 10;
    public AttendanceConfig? Attendance { get; set; }
    public List<string> WatchPaths { get; set; } = new();
    public UpdateSettings Update { get; set; } = new();

    public static readonly HashSet<string> SuspiciousProcessNames = new(
        new[] { "powershell", "cmd", "curl", "wget", "ncat", "netcat", "nc", "sqlplus", "ftp", "scp", "ssh", "rclone" }
    );
}

public class UpdateSettings
{
    public string ManifestUrl { get; set; } = string.Empty;
    public bool AutoUpdate { get; set; } = false;
    public int CheckIntervalMinutes { get; set; } = 720;
    public string UpdateScriptPath { get; set; } = string.Empty;
    public string DownloadDir { get; set; } = string.Empty;
}

public class UpdateManifest
{
    public string Version { get; set; } = string.Empty;
    public string? DownloadUrl { get; set; }
    public string? Sha256 { get; set; }
}

public class AttendanceConfig
{
    public string ShiftStart { get; set; } = "09:00";
    public string ShiftEnd { get; set; } = "18:00";
    public string LunchStart { get; set; } = "13:00";
    public int LunchDuration { get; set; } = 60;
}
