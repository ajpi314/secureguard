using System.Diagnostics;
using System.Security.Cryptography;
using System.Net;
using System.Net.Http;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace SecureGuard.Agent;

public class Worker : BackgroundService
{
    private readonly ILogger<Worker> _logger;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly AgentSettings _settings;
    private long? _lastBytesSent;
    private long? _lastBytesReceived;
    private readonly Dictionary<ConnectionKey, ConnectionCounter> _connectionCounters = new();
    private readonly Dictionary<string, DnsCacheEntry> _dnsCache = new(StringComparer.OrdinalIgnoreCase);
    private readonly object _dnsLock = new();
    private readonly SemaphoreSlim _dnsSemaphore = new(4, 4);
    private DateTime _nextUpdateCheck = DateTime.MinValue;
    private static readonly TimeSpan DnsSuccessTtl = TimeSpan.FromHours(6);
    private static readonly TimeSpan DnsFailureTtl = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan ConnectionCacheTtl = TimeSpan.FromMinutes(5);
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    public Worker(ILogger<Worker> logger, IHttpClientFactory httpClientFactory, IOptions<AgentSettings> options)
    {
        _logger = logger;
        _httpClientFactory = httpClientFactory;
        _settings = options.Value;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var baseInterval = Math.Max(5, _settings.IntervalSeconds);
        var random = new Random();
        var failureCount = 0;

        _logger.LogInformation("SecureGuard Agent starting, base interval {Interval}s", baseInterval);
        
        // Initial jitter to desynchronize start
        await Task.Delay(random.Next(500, 3000), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await CheckForUpdatesAsync(stoppingToken);
                await CollectAndSendAsync(stoppingToken);

                // Success - reset failures and wait normal interval
                failureCount = 0;
                await Task.Delay(TimeSpan.FromSeconds(baseInterval), stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                failureCount++;
                _logger.LogError(ex, "Telemetry failed (Attempt {Count}).", failureCount);

                // Exponential Backoff: base * 2^(count-1), capped at 5 mins
                var multiplier = Math.Pow(2, Math.Min(failureCount, 6)); // Max 64x
                var backoffSeconds = baseInterval * multiplier;
                backoffSeconds = Math.Min(backoffSeconds, 300); // Cap at 300s

                // Jitter +/- 20%
                var jitter = backoffSeconds * (random.NextDouble() * 0.4 - 0.2);
                var delay = TimeSpan.FromSeconds(backoffSeconds + jitter);

                _logger.LogWarning("Backing off for {Delay:F1}s...", delay.TotalSeconds);
                await Task.Delay(delay, stoppingToken);
            }
        }
    }

    private async Task CollectAndSendAsync(CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(_settings.BackendUrl) || string.IsNullOrWhiteSpace(_settings.ApiKey))
        {
            _logger.LogWarning("BackendUrl or ApiKey missing, skipping telemetry");
            return;
        }

        var net = GetNetworkCounters();
        var ip = GetPrimaryIp();
        var deltaSent = _lastBytesSent.HasValue ? net.BytesSent - _lastBytesSent.Value : 0;
        var deltaRecv = _lastBytesReceived.HasValue ? net.BytesReceived - _lastBytesReceived.Value : 0;
        _lastBytesSent = net.BytesSent;
        _lastBytesReceived = net.BytesReceived;

        var connectionResult = await GetConnectionsAsync(deltaSent, deltaRecv, ct);
        var processes = GetTopProcesses(connectionResult.ProcessTotals);
        var connections = connectionResult.Connections;
        var totalConnections = connections.Count;
        var estimatedConnections = connections.Count(c => c.IsEstimated);
        var resolvedDomains = connections.Count(c => !string.IsNullOrWhiteSpace(c.Domain));
        var estatsCoverage = totalConnections > 0
            ? Math.Round((double)(totalConnections - estimatedConnections) / totalConnections, 3)
            : 1d;
        var dnsCoverage = totalConnections > 0
            ? Math.Round((double)resolvedDomains / totalConnections, 3)
            : 1d;
        var withinSchedule = AutomationLogic.IsWithinSchedule(_settings.Attendance, DateTime.Now);
        var touchedFiles = DetectWorkFiles();
        var activityTags = new List<string>();
        if (!withinSchedule) activityTags.Add("after_hours");
        if (!withinSchedule && touchedFiles.Count > 0) activityTags.Add("work_files_after_hours");

        var payload = new
        {
            deviceId = string.IsNullOrWhiteSpace(_settings.DeviceId) ? Environment.MachineName : _settings.DeviceId,
            companyId = string.IsNullOrWhiteSpace(_settings.CompanyId) ? "org-default" : _settings.CompanyId,
            hostname = Environment.MachineName,
            username = Environment.UserName,
            os = RuntimeInformation.OSDescription,
            ip,
            agentVersion = AgentVersion,
            bytesSentTotal = net.BytesSent,
            bytesRecvTotal = net.BytesReceived,
            topProcesses = processes,
            connections,
            attendanceConfig = _settings.Attendance,
            activityTags,
            status = withinSchedule ? "online" : "after_hours",
            recentWorkFiles = touchedFiles.Take(5).ToArray(),
            metrics = new { deltaSent, deltaRecv },
            connectionStats = new
            {
                total = totalConnections,
                estimated = estimatedConnections,
                estatsCoverage,
                dnsCoverage
            }
        };

        var client = _httpClientFactory.CreateClient("backend");
        var endpoint = new Uri(new Uri(_settings.BackendUrl), "/api/telemetry");
        var request = new HttpRequestMessage(HttpMethod.Post, endpoint)
        {
            Content = new StringContent(JsonSerializer.Serialize(payload, JsonOptions), Encoding.UTF8, "application/json")
        };
        request.Headers.Add("x-api-key", _settings.ApiKey);

        using var response = await client.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            throw new HttpRequestException($"Backend rejected telemetry: {response.StatusCode} {response.ReasonPhrase}");
            // return; // Unreachable, throw ensures backoff triggering
        }

        var respText = await response.Content.ReadAsStringAsync(ct);
        _logger.LogInformation("Telemetry sent. Backend response: {Resp}", respText);
    }

    private async Task CheckForUpdatesAsync(CancellationToken ct)
    {
        var update = _settings.Update;
        if (update == null || string.IsNullOrWhiteSpace(update.ManifestUrl)) return;
        if (DateTime.UtcNow < _nextUpdateCheck) return;

        var intervalMinutes = Math.Max(60, update.CheckIntervalMinutes);
        _nextUpdateCheck = DateTime.UtcNow.AddMinutes(intervalMinutes);

        try
        {
            var client = _httpClientFactory.CreateClient("backend");
            using var response = await client.GetAsync(update.ManifestUrl, ct);
            if (!response.IsSuccessStatusCode) return;
            var json = await response.Content.ReadAsStringAsync(ct);
            var manifest = JsonSerializer.Deserialize<UpdateManifest>(json, JsonOptions);
            if (manifest == null || string.IsNullOrWhiteSpace(manifest.Version)) return;

            if (!Version.TryParse(manifest.Version, out var manifestVersion)) return;
            if (!Version.TryParse(AgentVersion, out var currentVersion)) return;
            if (manifestVersion <= currentVersion) return;

            _logger.LogWarning("Update available: {Version}", manifest.Version);
            if (!update.AutoUpdate || string.IsNullOrWhiteSpace(manifest.DownloadUrl)) return;

            if (string.IsNullOrWhiteSpace(update.DownloadDir)) return;
            Directory.CreateDirectory(update.DownloadDir);
            var fileName = $"secureguard-agent-{manifest.Version}.zip";
            var filePath = Path.Combine(update.DownloadDir, fileName);

            using var downloadResponse = await client.GetAsync(manifest.DownloadUrl, ct);
            downloadResponse.EnsureSuccessStatusCode();
            await using (var fileStream = File.Create(filePath))
            {
                await downloadResponse.Content.CopyToAsync(fileStream, ct);
            }

            if (string.IsNullOrWhiteSpace(manifest.Sha256))
            {
                _logger.LogCritical("Update aborted: Manifest missing SHA256 checksum. Security risk.");
                File.Delete(filePath);
                return;
            }

            using (var sha256 = SHA256.Create())
            await using (var stream = File.OpenRead(filePath))
            {
                var hashBytes = await sha256.ComputeHashAsync(stream, ct);
                var hashString = Convert.ToHexString(hashBytes);

                if (!hashString.Equals(manifest.Sha256, StringComparison.OrdinalIgnoreCase))
                {
                    _logger.LogCritical("Update aborted: Checksum mismatch! Expected {Expected}, got {Actual}. Possible tampering.", manifest.Sha256, hashString);
                    stream.Close(); // Ensure stream is closed before deleting
                    File.Delete(filePath);
                    return;
                }
            }
            _logger.LogInformation("Update package verified (SHA256).");

            _logger.LogInformation("Update package downloaded to {Path}", filePath);

            if (!string.IsNullOrWhiteSpace(update.UpdateScriptPath) && File.Exists(update.UpdateScriptPath))
            {
                var process = new Process
                {
                    StartInfo = new ProcessStartInfo
                    {
                        FileName = "powershell.exe",
                        Arguments = $"-ExecutionPolicy Bypass -File \"{update.UpdateScriptPath}\" -PackagePath \"{filePath}\"",
                        UseShellExecute = false,
                        CreateNoWindow = true
                    }
                };
                process.Start();
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Update check failed");
        }
    }

    private static (long BytesSent, long BytesReceived) GetNetworkCounters()
    {
        long sent = 0;
        long recv = 0;
        foreach (var nic in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (nic.OperationalStatus != OperationalStatus.Up) continue;
            try
            {
                var stats = nic.GetIPv4Statistics();
                sent += stats.BytesSent;
                recv += stats.BytesReceived;
            }
            catch
            {
                // ignore per-interface failures
            }
        }
        return (sent, recv);
    }

    private static string? GetPrimaryIp()
    {
        foreach (var nic in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (nic.OperationalStatus != OperationalStatus.Up) continue;
            if (nic.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
            try
            {
                var props = nic.GetIPProperties();
                foreach (var addr in props.UnicastAddresses)
                {
                    if (addr.Address.AddressFamily != System.Net.Sockets.AddressFamily.InterNetwork) continue;
                    return addr.Address.ToString();
                }
            }
            catch
            {
                // ignore interface failures
            }
        }
        return null;
    }

    private List<ProcessSample> GetTopProcesses(Dictionary<int, ProcessNetworkTotals> processTotals)
    {
        var list = new List<ProcessSample>();
        if (processTotals.Count == 0)
        {
            foreach (var proc in Process.GetProcesses())
            {
                try
                {
                    var name = proc.ProcessName;
                    var suspicious = AgentSettings.SuspiciousProcessNames.Contains(name.ToLowerInvariant());
                    list.Add(new ProcessSample(proc.Id, name, proc.WorkingSet64, suspicious, 0, 0, 0.2d, "memory"));
                }
                catch
                {
                    // access denied or disposed
                }
            }

            return list
                .OrderByDescending(p => p.WorkingSet)
                .Take(5)
                .ToList();
        }

        foreach (var entry in processTotals)
        {
            try
            {
                var proc = Process.GetProcessById(entry.Key);
                var name = proc.ProcessName;
                var suspicious = AgentSettings.SuspiciousProcessNames.Contains(name.ToLowerInvariant());
                list.Add(new ProcessSample(entry.Key, name, proc.WorkingSet64, suspicious, entry.Value.BytesSent, entry.Value.BytesRecv, 1d, "estats"));
            }
            catch
            {
                // access denied or disposed
            }
        }

        return list
            .OrderByDescending(p => p.BytesSent + p.BytesRecv)
            .Take(5)
            .ToList();
    }

    private async Task<(List<ConnectionSample> Connections, Dictionary<int, ProcessNetworkTotals> ProcessTotals)> GetConnectionsAsync(long deltaSentTotal, long deltaRecvTotal, CancellationToken ct)
    {
        var snapshots = GetActiveTcpConnectionStats();
        var now = DateTime.UtcNow;
        var deltas = new List<ConnectionDelta>(snapshots.Count);
        var processTotals = new Dictionary<int, ProcessNetworkTotals>();

        foreach (var snapshot in snapshots)
        {
            var delta = GetDeltaForConnection(snapshot, now);
            deltas.Add(delta);

            if (snapshot.Key.Pid > 0 && !delta.IsEstimated)
            {
                if (!processTotals.TryGetValue(snapshot.Key.Pid, out var totals))
                {
                    totals = new ProcessNetworkTotals();
                }
                totals.BytesSent += delta.BytesSent;
                totals.BytesRecv += delta.BytesRecv;
                processTotals[snapshot.Key.Pid] = totals;
            }
        }

        if (deltas.Count > 0 &&
            deltas.All(delta => delta.BytesSent == 0 && delta.BytesRecv == 0) &&
            (deltaSentTotal > 0 || deltaRecvTotal > 0))
        {
            var perConnSent = Math.Max(0, deltaSentTotal / deltas.Count);
            var perConnRecv = Math.Max(0, deltaRecvTotal / deltas.Count);
            deltas = deltas
                .Select(delta => new ConnectionDelta(delta.Key, perConnSent, perConnRecv, true))
                .ToList();

            processTotals.Clear();
        }

        CleanupConnectionCache(now);

        var domains = await ResolveDomainsAsync(deltas.Select(d => d.Key.RemoteIp), ct);
        var processNames = ResolveProcessNames(deltas.Select(d => d.Key.Pid));
        var connections = deltas.Select(delta =>
        {
            var resolution = domains.TryGetValue(delta.Key.RemoteIp, out var resolved) ? resolved : DomainResolution.Empty;
            var domain = NormalizeDomain(resolution.Domain);
            var domainSource = string.IsNullOrWhiteSpace(resolution.Source) ? "none" : resolution.Source;
            var domainConfidence = resolution.Confidence;
            processNames.TryGetValue(delta.Key.Pid, out var processName);
            var dataConfidence = delta.IsEstimated ? 0.2d : 1d;
            var overallConfidence = Math.Round((dataConfidence * 0.7d) + (domainConfidence * 0.3d), 2);
            return new ConnectionSample(
                delta.Key.RemoteIp,
                delta.Key.RemotePort,
                delta.BytesSent,
                delta.BytesRecv,
                domain,
                delta.Key.Pid,
                processName,
                delta.IsEstimated,
                dataConfidence,
                domainConfidence,
                overallConfidence,
                domainSource
            );
        }).ToList();

        return (connections, processTotals);
    }



    private List<string> DetectWorkFiles()
    {
        var result = new List<string>();
        if (_settings.WatchPaths == null || _settings.WatchPaths.Count == 0) return result;
        var threshold = DateTime.Now.AddMinutes(-30);
        foreach (var root in _settings.WatchPaths)
        {
            try
            {
                if (!Directory.Exists(root)) continue;
                foreach (var file in Directory.EnumerateFiles(root, "*", SearchOption.AllDirectories))
                {
                    try
                    {
                        var info = new FileInfo(file);
                        if (info.LastWriteTime >= threshold)
                        {
                            result.Add(file);
                            if (result.Count >= 5) return result;
                        }
                    }
                    catch
                    {
                        // ignore file read issues
                    }
                }
            }
            catch
            {
                // ignore directory access issues
            }
        }
        return result;
    }

    private List<ConnectionSnapshot> GetActiveTcpConnectionStats()
    {
        var results = new List<ConnectionSnapshot>();
        if (!RuntimeInformation.IsOSPlatform(OSPlatform.Windows)) return results;

        var bufferSize = 0;
        var result = GetExtendedTcpTable(IntPtr.Zero, ref bufferSize, true, AF_INET, TcpTableClass.TCP_TABLE_OWNER_PID_ALL, 0);
        if (result != ERROR_INSUFFICIENT_BUFFER) return results;

        var buffer = Marshal.AllocHGlobal(bufferSize);
        try
        {
            result = GetExtendedTcpTable(buffer, ref bufferSize, true, AF_INET, TcpTableClass.TCP_TABLE_OWNER_PID_ALL, 0);
            if (result != 0) return results;

            var rowCount = Marshal.ReadInt32(buffer);
            var rowPtr = buffer + sizeof(int);
            var rowSize = Marshal.SizeOf<MibTcpRowOwnerPid>();

            for (var i = 0; i < rowCount; i++)
            {
                var row = Marshal.PtrToStructure<MibTcpRowOwnerPid>(rowPtr);
                rowPtr += rowSize;

                if (row.state != MIB_TCP_STATE_ESTAB) continue;

                var localIp = new IPAddress(row.localAddr).ToString();
                var remoteIp = new IPAddress(row.remoteAddr).ToString();
                var localPort = NetworkToHostPort(row.localPort);
                var remotePort = NetworkToHostPort(row.remotePort);

                if (string.IsNullOrWhiteSpace(remoteIp) || remotePort <= 0) continue;

                var totals = TryGetTcpTotals(row);
                var key = new ConnectionKey(localIp, localPort, remoteIp, remotePort, (int)row.owningPid);
                results.Add(new ConnectionSnapshot(key, totals.BytesSentTotal, totals.BytesRecvTotal, totals.HasEstats));
            }
        }
        catch (Exception ex)
        {
            _logger.LogDebug(ex, "Failed to read TCP stats");
        }
        finally
        {
            Marshal.FreeHGlobal(buffer);
        }

        return results;
    }

    private ConnectionTotals TryGetTcpTotals(MibTcpRowOwnerPid row)
    {
        try
        {
            var baseRow = new MibTcpRow
            {
                state = row.state,
                localAddr = row.localAddr,
                localPort = row.localPort,
                remoteAddr = row.remoteAddr,
                remotePort = row.remotePort
            };

            EnableTcpEstats(ref baseRow);
            var (data, success) = GetTcpEstatsData(ref baseRow);
            return new ConnectionTotals(data.BytesSentTotal, data.BytesRecvTotal, success);
        }
        catch
        {
            return new ConnectionTotals(0, 0, false);
        }
    }

    private void EnableTcpEstats(ref MibTcpRow row)
    {
        var rw = new TcpEstatsDataRwV0 { EnableCollection = 1 };
        var rwSize = Marshal.SizeOf<TcpEstatsDataRwV0>();
        var rwPtr = Marshal.AllocHGlobal(rwSize);
        try
        {
            Marshal.StructureToPtr(rw, rwPtr, false);
            SetPerTcpConnectionEStats(ref row, TcpEstatsType.TcpConnectionEstatsData, rwPtr, 0, (uint)rwSize, IntPtr.Zero, 0, 0);
        }
        finally
        {
            Marshal.FreeHGlobal(rwPtr);
        }
    }

    private (ConnectionTotals Totals, bool Success) GetTcpEstatsData(ref MibTcpRow row)
    {
        var rodSize = Marshal.SizeOf<TcpEstatsDataRodV0>();
        var rodPtr = Marshal.AllocHGlobal(rodSize);
        try
        {
            var status = GetPerTcpConnectionEStats(
                ref row,
                TcpEstatsType.TcpConnectionEstatsData,
                IntPtr.Zero,
                0,
                0,
                IntPtr.Zero,
                0,
                0,
                rodPtr,
                0,
                (uint)rodSize
            );
            if (status != 0) return (new ConnectionTotals(0, 0, false), false);
            var rod = Marshal.PtrToStructure<TcpEstatsDataRodV0>(rodPtr);
            return (new ConnectionTotals(rod.DataBytesOut, rod.DataBytesIn, true), true);
        }
        finally
        {
            Marshal.FreeHGlobal(rodPtr);
        }
    }

    private ConnectionDelta GetDeltaForConnection(ConnectionSnapshot snapshot, DateTime now)
    {
        var deltaSent = snapshot.BytesSentTotal;
        var deltaRecv = snapshot.BytesRecvTotal;
        var isEstimated = !snapshot.HasEstats;

        if (_connectionCounters.TryGetValue(snapshot.Key, out var previous))
        {
            deltaSent = Math.Max(0, snapshot.BytesSentTotal - previous.BytesSentTotal);
            deltaRecv = Math.Max(0, snapshot.BytesRecvTotal - previous.BytesRecvTotal);
        }

        _connectionCounters[snapshot.Key] = new ConnectionCounter(snapshot.BytesSentTotal, snapshot.BytesRecvTotal, now);
        return new ConnectionDelta(snapshot.Key, deltaSent, deltaRecv, isEstimated);
    }

    private void CleanupConnectionCache(DateTime now)
    {
        var cutoff = now - ConnectionCacheTtl;
        var stale = _connectionCounters
            .Where(entry => entry.Value.LastSeen < cutoff)
            .Select(entry => entry.Key)
            .ToList();

        foreach (var key in stale)
        {
            _connectionCounters.Remove(key);
        }
    }

    private async Task<Dictionary<string, DomainResolution>> ResolveDomainsAsync(IEnumerable<string> ips, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var results = new Dictionary<string, DomainResolution>(StringComparer.OrdinalIgnoreCase);
        var tasks = new List<Task>();
        var uniqueIps = new HashSet<string>(ips.Where(ip => !string.IsNullOrWhiteSpace(ip)), StringComparer.OrdinalIgnoreCase);

        foreach (var ip in uniqueIps)
        {
            if (TryGetCachedDomain(ip, now, out var cached))
            {
                lock (results)
                {
                    results[ip] = cached;
                }
                continue;
            }

            tasks.Add(ResolveDomainAsync(ip, now, results, ct));
        }

        if (tasks.Count > 0)
        {
            await Task.WhenAll(tasks);
        }

        return results;
    }

    private bool TryGetCachedDomain(string ip, DateTime now, out DomainResolution resolution)
    {
        lock (_dnsLock)
        {
            if (_dnsCache.TryGetValue(ip, out var entry) && entry.ExpiresAt > now)
            {
                var source = entry.Domain != null ? "cache" : entry.Source;
                var confidence = entry.Domain != null ? Math.Min(entry.Confidence, 0.9d) : entry.Confidence;
                resolution = new DomainResolution(entry.Domain, confidence, source);
                return true;
            }
        }

        resolution = DomainResolution.Empty;
        return false;
    }

    private async Task ResolveDomainAsync(string ip, DateTime now, Dictionary<string, DomainResolution> results, CancellationToken ct)
    {
        await _dnsSemaphore.WaitAsync(ct);
        try
        {
            string? domain = null;
            var source = "none";
            var confidence = 0d;
            try
            {
                var entry = await Dns.GetHostEntryAsync(ip);
                domain = entry.HostName;
                if (string.Equals(domain, ip, StringComparison.OrdinalIgnoreCase))
                {
                    domain = null;
                }
                if (domain != null)
                {
                    source = "reverse_dns";
                    confidence = 1d;
                }
            }
            catch
            {
                domain = null;
            }

            var ttl = domain == null ? DnsFailureTtl : DnsSuccessTtl;
            lock (_dnsLock)
            {
                _dnsCache[ip] = new DnsCacheEntry(domain, now.Add(ttl), confidence, source);
            }
            lock (results)
            {
                results[ip] = new DomainResolution(domain, confidence, source);
            }
        }
        finally
        {
            _dnsSemaphore.Release();
        }
    }

    private static string? NormalizeDomain(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        return value.Trim().TrimEnd('.').ToLowerInvariant();
    }

    private static int NetworkToHostPort(uint port)
    {
        return (ushort)IPAddress.NetworkToHostOrder((short)port);
    }

    private static Dictionary<int, string> ResolveProcessNames(IEnumerable<int> pids)
    {
        var results = new Dictionary<int, string>();
        foreach (var pid in pids.Distinct())
        {
            if (pid <= 0) continue;
            try
            {
                var proc = Process.GetProcessById(pid);
                results[pid] = proc.ProcessName;
            }
            catch
            {
                // ignore access errors
            }
        }
        return results;
    }

    private static string AgentVersion => typeof(Worker).Assembly.GetName().Version?.ToString() ?? "1.0.0";

    private const int AF_INET = 2;
    private const uint ERROR_INSUFFICIENT_BUFFER = 122;
    private const uint MIB_TCP_STATE_ESTAB = 5;

    [DllImport("iphlpapi.dll", SetLastError = true)]
    private static extern uint GetExtendedTcpTable(
        IntPtr pTcpTable,
        ref int dwOutBufLen,
        bool sort,
        int ipVersion,
        TcpTableClass tblClass,
        uint reserved
    );

    [DllImport("iphlpapi.dll", SetLastError = true)]
    private static extern uint GetPerTcpConnectionEStats(
        ref MibTcpRow row,
        TcpEstatsType estatsType,
        IntPtr rw,
        uint rwVersion,
        uint rwSize,
        IntPtr ros,
        uint rosVersion,
        uint rosSize,
        IntPtr rod,
        uint rodVersion,
        uint rodSize
    );

    [DllImport("iphlpapi.dll", SetLastError = true)]
    private static extern uint SetPerTcpConnectionEStats(
        ref MibTcpRow row,
        TcpEstatsType estatsType,
        IntPtr rw,
        uint rwVersion,
        uint rwSize,
        IntPtr ros,
        uint rosVersion,
        uint rosSize
    );

    private enum TcpTableClass
    {
        TCP_TABLE_OWNER_PID_ALL = 5
    }

    private enum TcpEstatsType
    {
        TcpConnectionEstatsSynOpts = 0,
        TcpConnectionEstatsData = 1
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MibTcpRowOwnerPid
    {
        public uint state;
        public uint localAddr;
        public uint localPort;
        public uint remoteAddr;
        public uint remotePort;
        public uint owningPid;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MibTcpRow
    {
        public uint state;
        public uint localAddr;
        public uint localPort;
        public uint remoteAddr;
        public uint remotePort;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct TcpEstatsDataRwV0
    {
        public uint EnableCollection;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct TcpEstatsDataRodV0
    {
        public uint DataBytesOut;
        public uint DataSegsOut;
        public uint DataBytesIn;
        public uint DataSegsIn;
        public uint SegsOut;
        public uint SegsIn;
        public uint SoftErrorReasons;
        public uint SoftErrorReasonCount;
        public uint SndUna;
        public uint SndNxt;
        public uint SndMax;
        public uint ThruBytesAcked;
        public uint RcvNxt;
        public uint ThruBytesReceived;
        public uint ThruBytesReceivedOutOfOrder;
        public uint AdvertisedRcvWindow;
        public uint TimeBuffer;
    }

    private readonly record struct ConnectionSnapshot(ConnectionKey Key, long BytesSentTotal, long BytesRecvTotal, bool HasEstats);
    private readonly record struct ConnectionDelta(ConnectionKey Key, long BytesSent, long BytesRecv, bool IsEstimated);
    private readonly record struct ConnectionTotals(long BytesSentTotal, long BytesRecvTotal, bool HasEstats);

    private readonly record struct ConnectionKey(string LocalIp, int LocalPort, string RemoteIp, int RemotePort, int Pid);

    private sealed class ConnectionCounter
    {
        public ConnectionCounter(long bytesSentTotal, long bytesRecvTotal, DateTime lastSeen)
        {
            BytesSentTotal = bytesSentTotal;
            BytesRecvTotal = bytesRecvTotal;
            LastSeen = lastSeen;
        }

        public long BytesSentTotal { get; }
        public long BytesRecvTotal { get; }
        public DateTime LastSeen { get; }
    }

    private sealed class DnsCacheEntry
    {
        public DnsCacheEntry(string? domain, DateTime expiresAt, double confidence, string source)
        {
            Domain = domain;
            ExpiresAt = expiresAt;
            Confidence = confidence;
            Source = source;
        }

        public string? Domain { get; }
        public DateTime ExpiresAt { get; }
        public double Confidence { get; }
        public string Source { get; }
    }

    private sealed class ProcessNetworkTotals
    {
        public long BytesSent { get; set; }
        public long BytesRecv { get; set; }
    }

    private readonly record struct DomainResolution(string? Domain, double Confidence, string Source)
    {
        public static readonly DomainResolution Empty = new(null, 0d, "none");
    }
}

public record ProcessSample(int Pid, string Name, long WorkingSet, bool IsSuspicious, long BytesSent, long BytesRecv, double DataConfidence, string DataSource);

public record ConnectionSample(string RemoteIp, int Port, long BytesSent, long BytesRecv, string? Domain, int Pid, string? ProcessName, bool IsEstimated, double DataConfidence, double DomainConfidence, double Confidence, string DomainSource);


