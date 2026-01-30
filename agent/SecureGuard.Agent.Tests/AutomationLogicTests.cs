using System;
using Xunit;
using SecureGuard.Agent;

namespace SecureGuard.Agent.Tests
{
    public class AutomationLogicTests
    {
        [Fact]
        public void IsWithinSchedule_ReturnsTrue_WhenConfigIsNull()
        {
            var result = AutomationLogic.IsWithinSchedule(null, DateTime.Now);
            Assert.True(result);
        }

        [Fact]
        public void IsWithinSchedule_ReturnsTrue_InsideRegularShift()
        {
            var config = new AttendanceConfig { ShiftStart = "09:00", ShiftEnd = "18:00" };
            var time = new DateTime(2023, 1, 1, 12, 0, 0); // 12:00
            
            var result = AutomationLogic.IsWithinSchedule(config, time);
            Assert.True(result);
        }

        [Fact]
        public void IsWithinSchedule_ReturnsFalse_BeforeRegularShift()
        {
            var config = new AttendanceConfig { ShiftStart = "09:00", ShiftEnd = "18:00" };
            var time = new DateTime(2023, 1, 1, 8, 59, 0); // 08:59
            
            var result = AutomationLogic.IsWithinSchedule(config, time);
            Assert.False(result);
        }

        [Fact]
        public void IsWithinSchedule_ReturnsFalse_AfterRegularShift()
        {
            var config = new AttendanceConfig { ShiftStart = "09:00", ShiftEnd = "18:00" };
            var time = new DateTime(2023, 1, 1, 18, 01, 0); // 18:01
            
            var result = AutomationLogic.IsWithinSchedule(config, time);
            Assert.False(result);
        }

        [Fact]
        public void IsWithinSchedule_Handles_NightShift_CrossingMidnight()
        {
            // Shift: 22:00 PM to 06:00 AM
            var config = new AttendanceConfig { ShiftStart = "22:00", ShiftEnd = "06:00" };

            // 23:00 (Should be IN)
            Assert.True(AutomationLogic.IsWithinSchedule(config, new DateTime(2023, 1, 1, 23, 0, 0)));

            // 01:00 (Should be IN)
            Assert.True(AutomationLogic.IsWithinSchedule(config, new DateTime(2023, 1, 1, 1, 0, 0)));

            // 05:59 (Should be IN)
            Assert.True(AutomationLogic.IsWithinSchedule(config, new DateTime(2023, 1, 1, 5, 59, 0)));

            // 07:00 (Should be OUT)
            Assert.False(AutomationLogic.IsWithinSchedule(config, new DateTime(2023, 1, 1, 7, 0, 0)));

            // 21:00 (Should be OUT)
            Assert.False(AutomationLogic.IsWithinSchedule(config, new DateTime(2023, 1, 1, 21, 0, 0)));
        }
    }
}
