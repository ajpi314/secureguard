const { spawn, exec } = require('child_process');
const path = require('path');

/*
  CHAOS DRILL: "The Monkey" 🐒
  1. Starts Backend.
  2. Starts Load Test (500 agents).
  3. KILLS the Backend process in the middle of the test.
  4. Checks if clients handle it gracefully (or if we lose data).
*/

console.log('🐒 CHAOS MONKEY ENABLED: Preparing to break things...');

// 1. Start Backend
const backend = spawn('npm', ['run', 'start'], {
    cwd: path.join(__dirname, '../backend'),
    shell: true,
    stdio: 'pipe'
});

console.log('🚀 Backend Launched (PID: ' + backend.pid + ')');

backend.stdout.on('data', (d) => {
    const msg = d.toString();
    console.log(`[BACKEND] ${msg.trim()}`); // Log backend output
    if (msg.includes('running on port')) {
        console.log('✅ Backend is UP. Launching Load Test...');
        startLoadTest();
    }
});

backend.stderr.on('data', (d) => console.error(`[BACKEND ERROR] ${d}`));
backend.on('close', (code) => console.log(`[BACKEND EXIT] Code ${code}`));

// Keep process alive
setInterval(() => { }, 1000);

function startLoadTest() {
    // 2. Start Load Test
    const loadTest = spawn('node', ['scripts/load_test.js'], {
        cwd: path.join(__dirname, '..'),
        shell: true,
        stdio: 'inherit'
    });

    // 3. THE KILL (After 2 seconds)
    setTimeout(() => {
        console.log('\n🧨 BOOM! Killing Backend Process (Simulating Crash)...');

        // Windows 'taskkill' is more reliable than process.kill for tree
        exec('taskkill /F /IM node.exe', (err, stdout, stderr) => {
            if (err) console.error('Failed to kill:', err);
            else console.log('💀 Backend Process Terminated successfully.');

            console.log('👀 Watching Load Test output for error handling...');
        });

    }, 2500); // Kill at 2.5s (reqs usually finish at 5s)
}
