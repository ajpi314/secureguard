using System;

namespace SecureGuard.Agent;

public static class AutomationLogic
{
    public static bool IsWithinSchedule(AttendanceConfig? attendance, DateTime now)
    {
        if (attendance == null || string.IsNullOrWhiteSpace(attendance.ShiftStart) || string.IsNullOrWhiteSpace(attendance.ShiftEnd))
        {
            return true;
        }

        var start = ToMinutes(attendance.ShiftStart);
        var end = ToMinutes(attendance.ShiftEnd);
        var currentMinutes = now.Hour * 60 + now.Minute;

        if (end >= start)
        {
            // Normal shift (e.g. 09:00 to 18:00)
            return currentMinutes >= start && currentMinutes <= end;
        }
        else
        {
            // Night shift (e.g. 22:00 to 06:00)
            return currentMinutes >= start || currentMinutes <= end;
        }
    }

    private static int ToMinutes(string hhmm)
    {
        var parts = hhmm.Split(':');
        return int.Parse(parts[0]) * 60 + int.Parse(parts[1]);
    }
}
